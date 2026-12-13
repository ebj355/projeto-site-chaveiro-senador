/**
 * =====================================================================
 * SESSAO.JS - LOGIN, SESSÃO E PERMISSÕES
 * =====================================================================
 * Regras de acesso ao painel:
 *
 *   - Usuário padrão: se não existir nenhum usuário, o sistema cria
 *     admin (perfil Administrador), sem senha: ela é criada no primeiro acesso (não existe senha padrão).
 *     Se alguma conta antiga estiver marcada como "senhaPadrao", o painel mostra um aviso e exige a troca.
 *   - Login com usuário + senha (senha conferida por PBKDF2, ver seguranca.js).
 *   - Bloqueio progressivo por usuário após 5 erros seguidos:
 *       1º bloqueio 5 min · 2º 15 min · 3º em diante 60 min.
 *     Vale também para usuários que não existem (não revela quem existe).
 *   - Mensagem de erro genérica: "Usuário ou senha inválidos".
 *   - Sessão no sessionStorage com token aleatório; termina:
 *       · ao fechar a aba, · ao clicar em Sair,
 *       · após 30 min sem uso, · após 8 h de qualquer forma.
 *   - O perfil é relido do cadastro a cada verificação (se o admin
 *     desativar um usuário, ele perde o acesso na hora).
 *   - Cada ação restrita passa por Sessao.exigir('permissao').
 *
 * Perfis:
 *   admin    - dono do estacionamento: tudo
 *   operador - funcionário: pátio (entrada/saída) e histórico do dia
 *
 * Exposto em: window.Admin.Sessao
 * =====================================================================
 */
(function (raiz) {
    'use strict';

    var CHAVE_SESSAO = 'adm_sessao';
    var INATIVIDADE_MIN = 30;
    var DURACAO_MAX_HORAS = 8;
    var MAX_TENTATIVAS = 5;
    var BLOQUEIOS_MIN = [5, 15, 60];

    /** O que cada perfil pode fazer. */
    var PERMISSOES = {
        admin: ['painel', 'patio.ver', 'patio.entrada', 'patio.saida', 'patio.excluir',
                'historico.ver', 'historico.todas_datas', 'historico.excluir', 'historico.exportar',
                'usuarios.gerenciar', 'config.alterar', 'config.backup', 'auditoria.ver', 'auditoria.exportar',
                'relatorios.ver', 'faturamento.ver', 'catalogo.gerenciar', 'conteudo.gerenciar', 'orcamento.gerenciar', 'senha.propria'],
        operador: ['painel', 'patio.ver', 'patio.entrada', 'patio.saida', 'historico.ver',
                   'orcamento.gerenciar', 'senha.propria']
    };

    /** Atalhos para os outros módulos (resolvidos na hora do uso, pois carregam depois). */
    var Dados = function () { return raiz.Admin.Dados; };
    var Seg = function () { return raiz.Admin.Seguranca; };
    var Aud = function () { return raiz.Admin.Auditoria || raiz.Auditoria; };

    /* ---------------- sessão ---------------- */

    function lerSessao() {
        try { return JSON.parse(sessionStorage.getItem(CHAVE_SESSAO)); } catch (e) { return null; }
    }

    /** Grava a sessão atual no sessionStorage (some ao fechar a aba). */
    function gravarSessao(s) {
        try { sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify(s)); } catch (e) { /* sem sessionStorage */ }
    }

    function sessaoValida(s) {
        if (!s || !s.token || !s.userId) return false;
        var agora = Date.now();
        return agora - s.ultimoUso < INATIVIDADE_MIN * 60000 && agora - s.inicio < DURACAO_MAX_HORAS * 3600000;
    }

    /* ---------------- bloqueio por tentativas ---------------- */

    function chaveBloqueio(login) { return String(login || '').trim().toLowerCase() || '(vazio)'; }

    /** Erros, nº de bloqueios e fim do bloqueio de um login. */
    function situacaoBloqueio(login) {
        var todos = Dados().ler(Dados().CHAVES.bloqueios, {});
        return todos[chaveBloqueio(login)] || { erros: 0, bloqueios: 0, ate: 0 };
    }

    /** Atualiza (ou apaga, se situacao for null) o controle de bloqueio de um login. */
    function gravarBloqueio(login, situacao) {
        var todos = Dados().ler(Dados().CHAVES.bloqueios, {});
        if (situacao) todos[chaveBloqueio(login)] = situacao; else delete todos[chaveBloqueio(login)];
        Dados().salvar(Dados().CHAVES.bloqueios, todos);
    }

    var Sessao = {
        INATIVIDADE_MIN: INATIVIDADE_MIN,
        PERMISSOES: PERMISSOES,

        LOGIN_PADRAO: 'admin',

        /**
         * Se ainda não existe nenhum usuário, cria o Administrador SEM senha:
         * a primeira senha digitada no login passa a ser a dele.
         */
        garantirAdminPadrao: function () {
            if (Dados().usuarios().length) return Promise.resolve(false);
            // o hash criado aqui é descartado: nenhuma senha vem no código
            return this.criarUsuario('Administrador', this.LOGIN_PADRAO, Seg().gerarToken(24), 'admin', false).then(function (u) {
                if (Dados().usuarios().length) return false; // outra aba criou antes
                delete u.senha; delete u.hash; delete u.sal;
                u.primeiroAcesso = true;
                Dados().salvar(Dados().CHAVES.usuarios, [u]);
                Aud().registrar('SISTEMA_INSTALADO', { administrador: u.login }, u);
                return true;
            });
        },

        /** Usuário logado agora, ou null. Sempre relido do cadastro. */
        usuarioAtual: function () {
            var s = lerSessao();
            if (!sessaoValida(s)) return null;
            var u = Dados().usuarios().find(function (x) { return x.id === s.userId; });
            return u && u.ativo !== false ? u : null;
        },

        /** Sessão existia mas venceu (para avisar "sessão expirada"). */
        expirou: function () {
            var s = lerSessao();
            return !!s && !sessaoValida(s);
        },

        /** Segundos até a sessão expirar por inatividade (0 se não há sessão válida). */
        segundosRestantes: function () {
            var s = lerSessao();
            if (!sessaoValida(s)) return 0;
            var porInatividade = s.ultimoUso + INATIVIDADE_MIN * 60000 - Date.now();
            var porDuracao = s.inicio + DURACAO_MAX_HORAS * 3600000 - Date.now();
            return Math.max(0, Math.floor(Math.min(porInatividade, porDuracao) / 1000));
        },

        /** Chamado a cada clique/tecla: empurra o prazo de inatividade. */
        renovar: function () {
            var s = lerSessao();
            if (sessaoValida(s)) { s.ultimoUso = Date.now(); gravarSessao(s); }
        },

        /** O usuário logado tem esta permissão? */
        pode: function (permissao) {
            var u = this.usuarioAtual();
            return !!u && (PERMISSOES[u.perfil] || []).indexOf(permissao) !== -1;
        },

        /**
         * Garante a permissão antes de executar uma ação.
         * Se não tiver, registra ACESSO_NEGADO na auditoria e retorna false.
         */
        exigir: function (permissao) {
            if (this.pode(permissao)) return true;
            Aud().registrar('ACESSO_NEGADO', { permissao: permissao });
            if (raiz.Admin.UI) raiz.Admin.UI.toast('Você não tem permissão para esta ação.', 'erro');
            return false;
        },

        /**
         * Tenta entrar. Promise<{ok, msg, usuario, trocarSenha}>
         */
        entrar: function (login, senha) {
            var loginNorm = String(login || '').trim().toLowerCase();
            var bloq = situacaoBloqueio(loginNorm);
            var agora = Date.now();

            if (bloq.ate > agora) {
                var min = Math.ceil((bloq.ate - agora) / 60000);
                return Promise.resolve({ ok: false, msg: 'Acesso bloqueado por excesso de tentativas. Tente novamente em ' + min + ' min.' });
            }

            var usuario = Dados().usuarios().find(function (u) { return u.login === loginNorm; });
            if (usuario && usuario.primeiroAcesso) {
                var s = String(senha || '');
                if (Seg().validarSenhaForte(s, 'admin') !== '') {
                    return Promise.resolve({ ok: false, msg: 'Primeiro acesso: ' + Seg().validarSenhaForte(s, 'admin') });
                }
                var self = this;
                return Seg().hashSenha(s).then(function (h) {
                    var lista = Dados().usuarios();
                    var alvo = lista.find(function (u) { return u.id === usuario.id; });
                    alvo.senha = h; delete alvo.primeiroAcesso;
                    Dados().salvar(Dados().CHAVES.usuarios, lista);
                    Aud().registrar('SENHA_ALTERADA', { alvo: alvo.login }, alvo);
                    return self.entrar(login, s);
                });
            }
            // Mesmo sem usuário, faz o cálculo do hash para o tempo de resposta não revelar se o login existe
            var conferir = usuario
                ? Seg().verificarSenha(senha, usuario)
                : Seg().hashSenha(senha).then(function () { return false; });

            return conferir.then(function (ok) {
                if (!ok || !usuario || usuario.ativo === false) {
                    bloq.erros = (bloq.erros || 0) + 1;
                    bloq.ate = 0;
                    if (bloq.erros >= MAX_TENTATIVAS) {
                        var minutos = BLOQUEIOS_MIN[Math.min(bloq.bloqueios || 0, BLOQUEIOS_MIN.length - 1)];
                        bloq.ate = Date.now() + minutos * 60000;
                        bloq.bloqueios = (bloq.bloqueios || 0) + 1;
                        bloq.erros = 0;
                        gravarBloqueio(loginNorm, bloq);
                        Aud().registrar('LOGIN_BLOQUEADO', { login: loginNorm, minutos: minutos }, { login: loginNorm || '(vazio)', nome: '', perfil: '' });
                        return { ok: false, msg: 'Muitas tentativas incorretas. Acesso bloqueado por ' + minutos + ' minutos.' };
                    }
                    gravarBloqueio(loginNorm, bloq);
                    Aud().registrar('LOGIN_FALHA', { login: loginNorm, tentativa: bloq.erros }, { login: loginNorm || '(vazio)', nome: '', perfil: '' });
                    return { ok: false, msg: 'Usuário ou senha inválidos.' };
                }

                // Sucesso: zera bloqueio, cria sessão e migra o hash antigo, se for o caso
                gravarBloqueio(loginNorm, null);
                var atualizar = Seg().precisaAtualizarHash(usuario) ? Seg().hashSenha(senha) : Promise.resolve(null);
                return atualizar.then(function (novoHash) {
                    var lista = Dados().usuarios();
                    var u = lista.find(function (x) { return x.id === usuario.id; });
                    if (novoHash) { u.senha = novoHash; delete u.hash; delete u.sal; }
                    if (u.senhaPadrao) u.trocarSenha = true; // senha de fábrica não pode continuar
                    u.ultimoLoginAnterior = u.ultimoLogin || null;
                    u.ultimoLogin = new Date().toISOString();
                    Dados().salvar(Dados().CHAVES.usuarios, lista);

                    gravarSessao({ token: Seg().gerarToken(24), userId: u.id, inicio: Date.now(), ultimoUso: Date.now() });
                    Aud().registrar('LOGIN_OK', {}, u);
                    return { ok: true, usuario: u, trocarSenha: !!u.trocarSenha };
                });
            });
        },

        /**
         * Prepara um código de recuperação (64 bits) para o usuário logado SEM gravar nada.
         * O hash só é gravado quando a pessoa confirma que anotou o código (salvar()).
         * Promise<{codigo, salvar}>
         */
        prepararCodigo: function () {
            var eu = this.usuarioAtual();
            var codigo = Seg().gerarToken(8).toUpperCase().match(/.{4}/g).join('-');
            return Promise.resolve({
                codigo: codigo,
                salvar: function () {
                    return Seg().hashSenha(codigo.replace(/-/g, '')).then(function (h) {
                        var lista = Dados().usuarios();
                        var u = lista.find(function (x) { return x.id === eu.id; });
                        if (!u) return false;
                        u.recuperacao = h;
                        Dados().salvar(Dados().CHAVES.usuarios, lista);
                        return true;
                    });
                }
            });
        },

        /** Gera e grava um código de uma vez (compatibilidade). Promise<codigo> */
        gerarCodigo: function () {
            return this.prepararCodigo().then(function (p) {
                return p.salvar().then(function () { return p.codigo; });
            });
        },

        /** Esqueci a senha: confere o código e grava a nova. Promise<{ok, msg}> */
        redefinirSenha: function (login, codigo, nova) {
            var nome = String(login || '').trim().toLowerCase();
            var chave = 'recuperar:' + nome;
            var bloq = situacaoBloqueio(chave);
            var negar = function (msg) { return Promise.resolve({ ok: false, msg: msg }); };
            if (bloq.ate > Date.now()) return negar('Muitas tentativas. Aguarde ' + Math.ceil((bloq.ate - Date.now()) / 60000) + ' min.');
            var erro = Seg().validarSenhaForte(nova, nome);
            if (erro) return negar(erro);
            var alvo = Dados().usuarios().find(function (u) { return u.login === nome && u.ativo !== false && u.recuperacao; });
            var limpo = String(codigo || '').toUpperCase().replace(/[^0-9A-F]/g, '');
            // Sem usuário válido, faz o mesmo cálculo de hash: o tempo de resposta não revela se o usuário existe
            var conferir = alvo ? Seg().verificarSenha(limpo, { senha: alvo.recuperacao }) : Seg().hashSenha(limpo || 'x').then(function () { return false; });
            return conferir.then(function (ok) {
                if (!ok) {
                    bloq.erros = (bloq.erros || 0) + 1;
                    if (bloq.erros >= MAX_TENTATIVAS) { bloq.erros = 0; bloq.ate = Date.now() + BLOQUEIOS_MIN[1] * 60000; }
                    gravarBloqueio(chave, bloq);
                    Aud().registrar('LOGIN_FALHA', { login: nome, motivo: 'código de recuperação' }, { login: nome || '(vazio)', nome: '', perfil: '' });
                    return { ok: false, msg: 'Usuário ou código inválido.' };
                }
                return Seg().hashSenha(nova).then(function (h) {
                    var lista = Dados().usuarios();
                    var u = lista.find(function (x) { return x.id === alvo.id; });
                    u.senha = h; delete u.hash; delete u.sal; delete u.recuperacao; delete u.primeiroAcesso;
                    u.trocarSenha = false; u.senhaPadrao = false;
                    Dados().salvar(Dados().CHAVES.usuarios, lista);
                    gravarBloqueio(chave, null); gravarBloqueio(nome, null);
                    Aud().registrar('SENHA_ALTERADA', { alvo: u.login, motivo: 'esqueci a senha' }, u);
                    return { ok: true };
                });
            });
        },

        /** Sai do painel. motivo: 'LOGOUT' (clique) ou 'SESSAO_EXPIRADA'. */
        sair: function (motivo) {
            var s = lerSessao();
            if (s) {
                var u = Dados().usuarios().find(function (x) { return x.id === s.userId; });
                if (u) Aud().registrar(motivo || 'LOGOUT', {}, u);
            }
            try { sessionStorage.removeItem(CHAVE_SESSAO); } catch (e) { /* nada */ }
        },

        /** Cria um registro de usuário (sem gravar). Promise<usuario> */
        criarUsuario: function (nome, login, senha, perfil, trocarSenha) {
            return Seg().hashSenha(senha).then(function (h) {
                return {
                    id: Dados().novoId(),
                    nome: String(nome).trim(),
                    login: String(login).trim().toLowerCase(),
                    perfil: perfil === 'admin' ? 'admin' : 'operador',
                    senha: h,
                    ativo: true,
                    trocarSenha: !!trocarSenha,
                    criadoEm: new Date().toISOString(),
                    ultimoLogin: null
                };
            });
        },

        /** Valida nome/login/senha de um novo usuário. Retorna '' ou a mensagem de erro. */
        validarNovoUsuario: function (nome, login, senha, confirmacao) {
            if (String(nome || '').trim().length < 3) return 'Informe o nome (mínimo 3 letras).';
            if (!/^[a-z0-9._-]{3,30}$/i.test(String(login || '').trim())) return 'Usuário deve ter 3 a 30 caracteres (letras, números, ponto, hífen ou _).';
            var erro = Seg().validarSenhaForte(senha, login);
            if (erro) return erro;
            if (confirmacao !== undefined && senha !== confirmacao) return 'As senhas não conferem.';
            var existe = Dados().usuarios().some(function (u) { return u.login === String(login).trim().toLowerCase(); });
            return existe ? 'Já existe um usuário com esse login.' : '';
        },

        /** Minutos restantes de bloqueio para um login (0 = livre). Usado nos testes e na tela. */
        minutosBloqueado: function (login) {
            var b = situacaoBloqueio(login);
            return b.ate > Date.now() ? Math.ceil((b.ate - Date.now()) / 60000) : 0;
        }
    };

    raiz.Admin = raiz.Admin || {};
    raiz.Admin.Sessao = Sessao;
})(window);
