/** Tela Auditoria, modo servidor: quem tentou entrar, de qual IP, e barramento. */
(function (raiz) {
    'use strict';
    const A = raiz.Admin;
    const NOMES = {
        LOGIN_OK: 'Entrou', LOGIN_FALHA: 'Senha errada', LOGIN_BLOQUEADO: 'Usuário bloqueado', SAIU: 'Saiu',
        IP_BARRADO: 'Tentativa de IP barrado', IP_BARRADO_AUTOMATICO: 'IP barrado automaticamente', IP_NAO_AUTORIZADO: 'IP não autorizado',
        ACESSO_SEM_LOGIN: 'Acesso sem login', ACESSO_NEGADO: 'Sem permissão', SENHA_ALTERADA: 'Trocou a senha',
        USUARIOS_ALTERADOS: 'Alterou usuários', DADOS_GRAVADOS: 'Gravou dados', CATALOGO_PUBLICADO: 'Publicou o catálogo', SEGURANCA_BARRAR: 'Barrou IP', SEGURANCA_LIBERAR: 'Liberou IP',
        DUAS_ETAPAS_LIGADA: 'Ligou a verificação em duas etapas', DUAS_ETAPAS_DESLIGADA: 'Desligou a verificação em duas etapas',
        SEGURANCA_AUTORIZAR: 'Autorizou IP', SEGURANCA_DESAUTORIZAR: 'Removeu IP', SEGURANCA_SOMENTE: 'Restrição por IP',
        RECUPERACAO_PEDIDA: 'Pediu código de recuperação de senha', RECUPERACAO_FALHA: 'Código de recuperação errado',
        DADOS_RECUSADOS: 'Alteração recusada pelo servidor', ACESSO_LIBERADO: 'Acesso liberado pela hospedagem'
    };
    let caixa = null;

    function el(tag, props, ...filhos) {
        const n = Object.assign(document.createElement(tag), props || {});
        n.append(...filhos.filter((f) => f !== null && f !== undefined));
        return n;
    }
    const botao = (texto, acao, classe) => el('button', { type: 'button', className: 'btn btn-pequeno ' + (classe || 'btn-secundario'), textContent: texto, onclick: acao });

    async function chamar(corpo) {
        const r = await fetch('../api/painel.php?acao=seguranca', corpo ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Chaveiro': '1' }, body: JSON.stringify(corpo) } : { cache: 'no-store' });
        const json = await r.json();
        if (!r.ok) throw new Error(json.erro);
        return json;
    }

    async function desenhar(corpo) {
        let d;
        try { d = await chamar(corpo); } catch (e) { A.UI.toast(e.message || 'Sem conexão com o servidor.', 'erro'); return; }
        const fazer = (op, ip, extra) => () => desenhar({ op, ip, ...extra });
        const ipNovo = el('input', { className: 'campo', id: 'seg-ip', placeholder: 'Ex.: 189.10.20.30' });
        ipNovo.setAttribute('aria-label', 'Endereço IP');
        const restringir = el('input', { type: 'checkbox', id: 'seg-somente', checked: d.somente, onchange: (e) => desenhar({ op: 'somente', ligado: e.target.checked }) });
        const linhaIp = (item, rotulo, acao) => el('li', {}, el('span', { textContent: `${item.ip} · ${rotulo} ` }), acao);
        caixa.replaceChildren(
            el('h2', { textContent: 'Acessos ao servidor' }),
            el('p', { textContent: `Seu endereço: ${d.meuIp} · Histórico ${d.integro ? 'íntegro' : 'ADULTERADO'}`, className: d.integro ? '' : 'seg-alerta' }),
            el('label', {}, restringir, ' Permitir entrada somente dos endereços autorizados'),
            el('div', { className: 'seg-linha' }, ipNovo,
                botao('Autorizar', () => desenhar({ op: 'autorizar', ip: ipNovo.value.trim() })),
                botao('Barrar', () => desenhar({ op: 'barrar', ip: ipNovo.value.trim() }), 'btn-perigo')),
            el('h3', { textContent: 'Autorizados' }),
            el('ul', {}, ...d.autorizados.map((i) => linhaIp(i, i.nome || '', botao('Remover', fazer('desautorizar', i.ip))))),
            el('h3', { textContent: 'Barrados' }),
            el('ul', {}, ...d.barrados.map((i) => linhaIp(i, i.motivo || '', botao('Liberar', fazer('liberar', i.ip))))),
            el('div', { className: 'seg-tabela' }, el('table', {},
                el('thead', {}, el('tr', {}, ...['Quando', 'Usuário', 'IP', 'O que houve', 'Detalhe', ''].map((c) => el('th', { textContent: c })))),
                el('tbody', {}, ...d.registro.filter((l) => l.acao !== 'DADOS_GRAVADOS').map((l) => el('tr', {},
                    el('td', { textContent: new Date(l.quando).toLocaleString('pt-BR') }),
                    el('td', { textContent: l.usuario }),
                    el('td', { textContent: l.ip, title: l.navegador }),
                    el('td', { textContent: NOMES[l.acao] || l.acao }),
                    el('td', { textContent: l.detalhe }),
                    el('td', {}, l.ip !== d.meuIp ? botao('Barrar', fazer('barrar', l.ip)) : null)))))));
    }

    /* ---- Verificação em duas etapas (Configurações) ---- */
    async function doisFatores(corpo) {
        const r = await fetch('../api/painel.php?acao=2fa', corpo ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Chaveiro': '1' }, body: JSON.stringify(corpo) } : { cache: 'no-store' });
        const json = await r.json();
        if (!r.ok) throw new Error(json.erro);
        return json;
    }
    const campo = (id, rotulo, props) => el('label', { className: 'rotulo' }, rotulo, el('input', { id, className: 'campo', autocomplete: 'off', ...props }));
    const tentar = (tarefa) => async () => { try { await tarefa(); } catch (e) { A.UI.toast(e.message || 'Sem conexão com o servidor.', 'erro'); } };

    function cartao2fa(...filhos) {
        document.getElementById('totp-caixa').replaceChildren(el('h3', { textContent: 'Verificação em duas etapas' }), ...filhos);
    }

    async function desenhar2fa() {
        const { ativo } = await doisFatores();
        const senha = campo('totp-senha', 'Sua senha', { type: 'password', autocomplete: 'current-password' });
        const valor = (no) => no.querySelector('input').value.trim();
        if (ativo) {
            const codigo = campo('totp-codigo', 'Código do aplicativo ou reserva', { maxLength: 10 });
            cartao2fa(el('p', { textContent: 'Ligada. O login pede a senha e um código do celular.' }), senha, codigo,
                botao('Desligar', tentar(async () => { await doisFatores({ op: 'desativar', senha: valor(senha), codigo: valor(codigo) }); await desenhar2fa(); }), 'btn-perigo'));
            return;
        }
        const iniciar = botao('Ligar', tentar(async () => {
            const d = await doisFatores({ op: 'iniciar', senha: valor(senha) });
            const codigo = campo('totp-codigo', 'Código de 6 números que o aplicativo mostrar', { inputMode: 'numeric', maxLength: 6, autocomplete: 'one-time-code' });
            const ativar = botao('Confirmar', tentar(async () => {
                const { reserva } = await doisFatores({ op: 'ativar', codigo: valor(codigo) });
                cartao2fa(el('p', { textContent: 'Ligada. Guarde estes códigos reserva em papel. Cada um vale uma vez e eles não aparecem de novo.' }),
                    el('pre', { id: 'totp-reservas', textContent: reserva.join('\n') }), botao('Já guardei', tentar(desenhar2fa)));
            }));
            ativar.id = 'totp-ativar';
            cartao2fa(el('p', { textContent: 'Leia o QR Code com o Google Authenticator ou similar, ou digite a chave.' }),
                el('img', { src: A.QR.imagem(d.uri), alt: 'QR Code para o aplicativo autenticador' }),
                el('code', { id: 'totp-segredo', textContent: d.segredo.replace(/(.{4})/g, '$1 ').trim() }), codigo, ativar);
        }));
        iniciar.id = 'totp-iniciar';
        cartao2fa(el('p', { textContent: 'Desligada. Ligue para que só a senha não baste para entrar.' }), senha, iniciar);
    }

    function observar2fa() {
        const tela = document.getElementById('tela-config');
        if (!tela) return;
        new MutationObserver(() => {
            const eu = A.Sessao.usuarioAtual();
            const caixa2fa = document.getElementById('totp-caixa');
            if (tela.classList.contains('hidden') || !A.Servidor.ativo || !eu || eu.perfil !== 'admin') { if (caixa2fa) caixa2fa.remove(); return; }
            if (caixa2fa) return;
            tela.prepend(el('section', { className: 'cartao seg-caixa', id: 'totp-caixa' }));
            tentar(desenhar2fa)();
        }).observe(tela, { attributes: true, attributeFilter: ['class'] });
    }
    document.addEventListener('DOMContentLoaded', observar2fa);

    /** Chamado sempre que a tela Auditoria fica visível. */
    function observar() {
        const tela = document.getElementById('tela-auditoria');
        if (!tela) return;
        new MutationObserver(() => {
            const visivel = !tela.classList.contains('hidden');
            const eu = A.Sessao.usuarioAtual();
            if (!visivel || !A.Servidor.ativo || !eu || eu.perfil !== 'admin') { if (caixa && !visivel) caixa.remove(); return; }
            if (caixa && caixa.isConnected) return;
            caixa = el('section', { className: 'cartao seg-caixa', id: 'seg-caixa' });
            tela.prepend(caixa);
            desenhar();
        }).observe(tela, { attributes: true, attributeFilter: ['class'] });
    }
    document.addEventListener('DOMContentLoaded', observar);
})(window);
