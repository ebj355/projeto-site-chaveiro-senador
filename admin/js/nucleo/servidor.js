/**
 * SERVIDOR.JS - usa a API PHP quando o painel está numa hospedagem.
 * Com API: login e permissões são conferidos no servidor e os dados ficam lá
 * (o navegador guarda só uma cópia enquanto a sessão está aberta).
 * Sem API: só funciona no próprio computador (localhost); publicado, o painel fica bloqueado.
 */
(function (raiz) {
    'use strict';

    const A = raiz.Admin;
    const API = '../api/painel.php';
    const USUARIOS = A.Dados.CHAVES.usuarios;
    const SINCRONIZADAS = ['est_patio', 'est_historico', 'est_config', 'chaveiro_clientes_v1', 'chaveiro_orcamentos_v2',
        'chaveiro_favoritos_v1', 'adm_auditoria', 'adm_auditoria_ancora', 'adm_senha_faturamento', A.Dados.CHAVES.faqDicas];
    const gravarLocal = Storage.prototype.setItem;
    const apagarLocal = Storage.prototype.removeItem;
    const local = ['localhost', '127.0.0.1', '[::1]', ''].includes(raiz.location.hostname);

    const versoes = {};
    const senhas = new Map(); // registro de hash -> senha digitada (só em memória)
    let ativo = false;
    let aplicando = false;
    let fila = Promise.resolve();
    let senhaAtual = '';
    let publicar = null;

    const avisar = (msg) => A.UI && A.UI.toast(msg, 'erro');

    async function chamar(acao, corpo) {
        const resposta = await fetch(`${API}?acao=${acao}`, corpo === undefined ? { cache: 'no-store' } : {
            method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Chaveiro': '1' }, body: JSON.stringify(corpo)
        });
        const json = await resposta.json().catch(() => ({ erro: 'Resposta inválida do servidor.' }));
        return { status: resposta.status, ...json };
    }

    function aplicar(chave, valor) {
        aplicando = true;
        try {
            if (valor === null || valor === 'null') apagarLocal.call(localStorage, chave);
            else gravarLocal.call(localStorage, chave, valor);
        } finally { aplicando = false; }
    }

    function guardarUsuarios(lista) {
        const limpa = lista.map(({ senha, hash, sal, novaSenha, ...resto }) => resto);
        gravarLocal.call(localStorage, USUARIOS, JSON.stringify(limpa));
    }

    async function enviar(chave, valor) {
        const r = await chamar('dados', { chave, valor, versao: versoes[chave] || 0 });
        if (r.status === 200) { versoes[chave] = r.versao; return; }
        if (r.status === 409) {
            versoes[chave] = r.versao;
            if (chave !== 'catalogo') { aplicar(chave, r.valor); raiz.dispatchEvent(new Event('dados-restaurados')); }
            avisar('Esses dados foram alterados em outro computador. Confira e refaça sua alteração.');
            return;
        }
        avisar(r.erro || 'Não foi possível salvar no servidor.');
        await baixarDados(); // recusado: a tela volta ao que está gravado
        raiz.dispatchEvent(new Event('dados-restaurados'));
    }
    const enfileirar = (tarefa) => { fila = fila.then(tarefa).catch(() => avisar('Sem conexão com o servidor. A alteração não foi salva.')); return fila; };

    async function baixarDados() {
        const [u, d] = await Promise.all([chamar('usuarios'), chamar('dados')]);
        if (u.status !== 200 || d.status !== 200) throw new Error('sem acesso aos dados');
        guardarUsuarios(u.usuarios);
        SINCRONIZADAS.forEach((chave) => {
            versoes[chave] = d.dados[chave] ? d.dados[chave].versao : 0;
            aplicar(chave, d.dados[chave] ? d.dados[chave].valor : null);
        });
        versoes.catalogo = d.dados.catalogo ? d.dados.catalogo.versao : 0;
        if (d.dados.catalogo && raiz.CatalogoBackup) await raiz.CatalogoBackup.importar(JSON.parse(d.dados.catalogo.valor), true);
        raiz.dispatchEvent(new Event('dados-restaurados'));
    }

    function limpar() {
        [...SINCRONIZADAS, USUARIOS].forEach((chave) => apagarLocal.call(localStorage, chave));
    }

    function ligarModoServidor() {
        ativo = true;
        const S = A.Sessao;
        const Seg = A.Seguranca;
        const original = { sair: S.sair.bind(S), hash: Seg.hashSenha.bind(Seg), verificar: Seg.verificarSenha.bind(Seg), salvar: A.Dados.salvar };

        Storage.prototype.setItem = function (chave, valor) {
            gravarLocal.call(this, chave, valor);
            if (this === localStorage && !aplicando && SINCRONIZADAS.includes(chave)) enfileirar(() => enviar(chave, String(valor)));
        };
        Storage.prototype.removeItem = function (chave) {
            apagarLocal.call(this, chave);
            if (this === localStorage && !aplicando && SINCRONIZADAS.includes(chave)) enfileirar(() => enviar(chave, 'null'));
        };
        raiz.addEventListener('catalogo-gravado', () => {
            if (!S.pode('catalogo.gerenciar')) return;
            clearTimeout(publicar);
            publicar = setTimeout(() => {
                raiz.CatalogoBackup.exportar().then((c) => enfileirar(() => enviar('catalogo', JSON.stringify(c))));
                const html = raiz.CatalogoAdmin.html();
                if (html) enfileirar(async () => { const r = await chamar('publicar-catalogo', { html }); if (r.status !== 200) avisar(r.erro); });
            }, 1500);
        });

        Seg.hashSenha = (senha) => original.hash(senha).then((registro) => { senhas.set(registro, senha); return registro; });
        Seg.verificarSenha = (senha, usuario) => {
            if (!usuario || usuario.senha || usuario.hash) return original.verificar(senha, usuario);
            senhaAtual = senha;
            return chamar('conferir-senha', { senha }).then((r) => r.ok === true);
        };

        A.Dados.salvar = (chave, valor) => {
            if (chave !== USUARIOS) return original.salvar(chave, valor);
            const eu = S.usuarioAtual();
            const lista = valor.map((u) => ({ ...u, novaSenha: u.senha ? senhas.get(u.senha) : undefined }));
            senhas.clear();
            const meu = eu && lista.find((u) => u.id === eu.id);
            guardarUsuarios(valor);
            enfileirar(async () => {
                let r = { status: 200 };
                if (meu && meu.novaSenha) {
                    r = await chamar('minha-senha', { atual: senhaAtual, nova: meu.novaSenha });
                    senhaAtual = '';
                    if (r.status === 200) await baixarDados();
                } else if (eu && eu.perfil === 'admin') {
                    r = await chamar('usuarios', { usuarios: lista });
                }
                if (r.status !== 200) { avisar(r.erro); await baixarDados(); }
                A.App.atualizarEstado();
            });
            return true;
        };

        S.garantirAdminPadrao = () => Promise.resolve(false);
        S.entrar = async (login, senha, codigo) => {
            const r = await chamar('entrar', { login: String(login).trim().toLowerCase(), senha, codigo });
            if (r.status !== 200) return { ok: false, msg: r.erro, precisa2fa: r.precisa2fa === true };
            limpar();
            if (r.usuario.trocarSenha) { senhaAtual = senha; guardarUsuarios([r.usuario]); }
            else await baixarDados();
            sessionStorage.setItem('adm_sessao', JSON.stringify({ token: Seg.gerarToken(24), userId: r.usuario.id, inicio: Date.now(), ultimoUso: Date.now() }));
            return { ok: true, usuario: r.usuario, trocarSenha: r.usuario.trocarSenha };
        };
        S.pedirCodigo = () => chamar('esqueci', {});
        S.redefinirSenha = async (login, codigo, nova) => {
            const r = await chamar('redefinir', { login: String(login).trim().toLowerCase(), codigo, nova });
            return r.status === 200 ? { ok: true } : { ok: false, msg: r.erro };
        };
        S.sair = (motivo) => {
            original.sair(motivo);
            enfileirar(() => chamar('sair', {})).then(limpar);
        };
    }

    A.Servidor = {
        /** Resolve antes de o painel mostrar qualquer tela. */
        async preparar() {
            let estado = null;
            try {
                const r = await fetch(`${API}?acao=estado`, { cache: 'no-store' });
                estado = await r.json();
            } catch (e) { /* sem PHP ou sem rede */ }
            if (!estado || estado.servidor !== true) {
                if (local) return true;
                document.body.innerHTML = '<main style="max-width:32rem;margin:15vh auto;padding:1.5rem;font-family:system-ui"><h1>Painel indisponível</h1><p>Por segurança, o painel só funciona na internet com o servidor PHP ativo.</p></main>';
                return false;
            }
            ligarModoServidor();
            const s = await chamar('usuarios');
            if (s.status === 200) await baixarDados();
            else if (!s.trocarSenha) { sessionStorage.removeItem('adm_sessao'); limpar(); }
            return true;
        },
        async salvarFaqDicas(conteudo) {
            const chave = A.Dados.CHAVES.faqDicas;
            if (!ativo) {
                if (!A.Dados.salvar(chave, conteudo)) throw new Error('Não foi possível salvar neste navegador.');
                return;
            }
            const r = await chamar('dados', {
                chave,
                valor: JSON.stringify(conteudo),
                versao: versoes[chave] || 0
            });
            if (r.status === 200) {
                versoes[chave] = r.versao;
                aplicar(chave, JSON.stringify(conteudo));
                return;
            }
            if (r.status === 409) {
                versoes[chave] = r.versao;
                aplicar(chave, r.valor);
                raiz.dispatchEvent(new Event('dados-restaurados'));
                throw new Error('O conteúdo foi alterado em outro computador. Recarregue a tela antes de tentar novamente.');
            }
            throw new Error(r.erro || 'Não foi possível salvar o conteúdo no servidor.');
        },
        get ativo() { return ativo; }
    };
})(window);
