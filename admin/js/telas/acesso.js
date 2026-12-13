/**
 * =====================================================================
 * TELAS/ACESSO.JS - LOGIN E TROCA DE SENHA
 * =====================================================================
 *   #form-login  : login (usuário admin, senha criada no primeiro acesso; bloqueio progressivo em sessao.js)
 *   #form-troca  : troca obrigatória após o admin redefinir a senha
 *   #form-conta  : "Trocar minha senha" (modal, a qualquer momento)
 *   Código de recuperação (modo local): aparece na tela uma única vez e só é
 *   gravado (como hash) quando a pessoa toca em "Já guardei". Nunca vai para arquivo.
 *
 * Exposto em: window.Admin.Telas.acesso
 * =====================================================================
 */
(function (raiz) {
    'use strict';

    var A = raiz.Admin;
    var UI = A.UI, $ = UI.$;

    /** Qual formulário mostrar na tela de acesso. */
    function mostrarFormulario(qual) {
        ['login', 'troca', 'esqueci'].forEach(function (f) {
            $('form-' + f).classList.toggle('hidden', f !== qual);
        });
        $('acesso-titulo').textContent = { login: 'Área Restrita', troca: 'Nova senha', esqueci: 'Esqueci a senha' }[qual];
        var foco = { login: 'login-usuario', troca: 'troca-senha', esqueci: 'esq-usuario' }[qual];
        setTimeout(function () { $(foco).focus(); }, 50);
    }

    /** Desabilita o botão enquanto o hash da senha é calculado (~0,2 s). */
    function ocupado(form, sim) {
        var b = form.querySelector('button[type=submit]');
        if (b) b.disabled = sim;
    }

    /** Troca a senha do usuário logado (usada no modal e na troca obrigatória). */
    function gravarNovaSenha(usuario, nova, acao) {
        return A.Seguranca.hashSenha(nova).then(function (h) {
            var lista = A.Dados.usuarios();
            var u = lista.find(function (x) { return x.id === usuario.id; });
            u.senha = h;
            delete u.hash; delete u.sal;
            u.trocarSenha = false;
            u.senhaPadrao = false;
            u.senhaAlteradaEm = new Date().toISOString();
            A.Dados.salvar(A.Dados.CHAVES.usuarios, lista);
            A.Auditoria.registrar(acao || 'SENHA_ALTERADA', { alvo: u.login });
        });
    }

    /** Código de recuperação que está na tela esperando o "Já guardei". Só existe na memória: nunca vai para arquivo. */
    var codigoPendente = null;

    /** Apaga o código da tela e da memória. */
    function esconderCodigo() {
        codigoPendente = null;
        $('codigo-recuperacao-texto').textContent = '';
        $('aviso-codigo').classList.add('hidden');
    }

    /**
     * No computador: admin sem código recebe um, mostrado na tela uma única vez.
     * O hash só é gravado quando a pessoa toca em "Já guardei" (regra do SEGURANCA.md).
     */
    function mostrarCodigo(forcar) {
        var u = A.Sessao.usuarioAtual();
        if (A.Servidor.ativo || !u || u.perfil !== 'admin' || (u.recuperacao && !forcar)) return;
        A.Sessao.prepararCodigo().then(function (p) {
            codigoPendente = p;
            $('codigo-recuperacao-texto').textContent = p.codigo;
            $('aviso-codigo').classList.remove('hidden');
            $('aviso-codigo').scrollIntoView({ block: 'nearest' });
        });
    }

    /** Escreve o tamanho mínimo da senha (uma única fonte: Seguranca.MIN_SENHA) em todos os textos da tela. */
    function preencherMinimo() {
        document.querySelectorAll('[data-min-senha]').forEach(function (el) { el.textContent = A.Seguranca.MIN_SENHA; });
    }

    /** Lista "pelo menos 12 caracteres / tem letra / tem número" que marca sozinha enquanto digita. */
    function ligarRegrasDeSenha() {
        document.querySelectorAll('[data-regras-para]').forEach(function (lista) {
            var campo = $(lista.dataset.regrasPara);
            if (!campo) return;
            var desenhar = function () {
                var u = lista.dataset.regrasPara === 'troca-senha' ? A.Sessao.usuarioAtual() : null;
                var regras = A.Seguranca.regrasSenha(campo.value, u && u.login);
                lista.replaceChildren.apply(lista, regras.map(function (r) {
                    var li = document.createElement('li');
                    li.className = r.ok && campo.value ? 'ok' : '';
                    var ic = document.createElement('i');
                    ic.className = r.ok && campo.value ? 'ri-checkbox-circle-fill' : 'ri-checkbox-blank-circle-line';
                    ic.setAttribute('aria-hidden', 'true');
                    li.append(ic, document.createTextNode(' ' + r.texto + (r.ok && campo.value ? ' (ok)' : '')));
                    return li;
                }));
            };
            campo.addEventListener('input', desenhar);
            if (campo.form) campo.form.addEventListener('reset', function () { setTimeout(desenhar, 0); });
            desenhar();
        });
    }

    /**
     * Avisa quando o Caps Lock está ligado em QUALQUER campo de senha do painel
     * (login, nova senha, minha conta, usuários, faturamento...), inclusive nos
     * campos criados depois, como o de "Redefinir senha". O aviso é criado sob
     * demanda, logo abaixo do campo. No login reaproveita o #login-caps do HTML.
     * Observação: o navegador só informa o Caps Lock quando uma tecla é apertada.
     */
    function ligarAvisoCaps() {
        var avisos = new WeakMap();
        var ehSenha = function (el) {
            return !!(el && el.matches && el.matches('input[type="password"], input[data-caps]'));
        };
        var avisoDe = function (campo) {
            var a = avisos.get(campo);
            if (a && a.isConnected) return a;
            a = campo.id === 'login-senha' ? $('login-caps') : null;
            if (!a) {
                a = document.createElement('p');
                a.className = 'aviso-caps hidden';
                a.setAttribute('role', 'status');
                var ic = document.createElement('i');
                ic.className = 'ri-error-warning-fill';
                ic.setAttribute('aria-hidden', 'true');
                a.append(ic, document.createTextNode(' Caps Lock está ligado.'));
                (campo.closest('.relative') || campo).insertAdjacentElement('afterend', a);
            }
            avisos.set(campo, a);
            return a;
        };
        var checar = function (e) {
            if (!ehSenha(e.target)) return;
            var ligado = !!(e.getModifierState && e.getModifierState('CapsLock'));
            if (!ligado && !avisos.has(e.target)) return; // nada a esconder: não cria aviso à toa
            avisoDe(e.target).classList.toggle('hidden', !ligado);
        };
        document.addEventListener('keydown', checar);
        document.addEventListener('keyup', checar);
        document.addEventListener('focusout', function (e) {
            if (ehSenha(e.target) && avisos.has(e.target)) avisoDe(e.target).classList.add('hidden');
        });
        // Campos com botão "mostrar senha" viram type=text: continuam com o aviso
        document.querySelectorAll('.mostrar-senha').forEach(function (b) {
            var campo = $(b.dataset.alvo);
            if (campo) campo.dataset.caps = '1';
        });
    }

    var Acesso = {
        /** Chamado pelo app quando não há sessão. */
        exibir: function () {
            var u = A.Sessao.usuarioAtual();
            if (u && u.trocarSenha) return mostrarFormulario('troca');
            mostrarFormulario('login');
            var dica = $('login-primeiro-acesso');
            var primeiro = !A.Servidor.ativo && A.Dados.usuarios().some(function (x) { return x.primeiroAcesso; });
            if (dica) dica.classList.toggle('hidden', !primeiro);
            esconderCodigo();
        },

        /** Liga os eventos dos formulários de login, troca de senha e "minha conta". */
        iniciar: function () {
            preencherMinimo();
            ligarRegrasDeSenha();
            ligarAvisoCaps();

            /* ---- Login ---- */
            $('form-login').addEventListener('submit', function (e) {
                e.preventDefault();
                var form = e.target;
                var login = $('login-usuario').value;
                var senha = $('login-senha').value;
                if (!login.trim() || !senha) { UI.erroForm('login-erro', 'Informe usuário e senha.'); return; }
                ocupado(form, true);
                A.Sessao.entrar(login, senha, $('login-codigo').value.trim()).then(function (r) {
                    ocupado(form, false);
                    $('login-codigo').value = '';
                    if (r.precisa2fa) {
                        $('login-codigo-area').classList.remove('hidden');
                        UI.erroForm('login-erro', r.msg); $('login-codigo').focus(); return;
                    }
                    $('login-senha').value = '';
                    if (!r.ok) { UI.erroForm('login-erro', r.msg); $('login-senha').focus(); return; }
                    $('login-codigo-area').classList.add('hidden');
                    UI.erroForm('login-erro', '');
                    form.reset();
                    if (r.trocarSenha) { mostrarFormulario('troca'); return; }
                    UI.toast('Bem-vindo(a), ' + r.usuario.nome.split(' ')[0] + '!');
                    A.App.atualizarEstado('painel');
                    mostrarCodigo();
                });
            });

            /* ---- Esqueci a senha ---- */
            $('btn-esqueci').addEventListener('click', function () {
                UI.erroForm('esq-erro', '');
                $('esq-onde').textContent = A.Servidor.ativo
                    ? 'Criamos o arquivo dados/codigo-recuperacao.txt na hospedagem. Abra-o e copie o código. Vale por 30 minutos.'
                    : 'Digite o código de recuperação que você anotou.';
                if (A.Servidor.ativo) A.Sessao.pedirCodigo();
                mostrarFormulario('esqueci');
            });
            $('btn-voltar').addEventListener('click', function () { $('form-esqueci').reset(); mostrarFormulario('login'); });
            $('btn-codigo-ok').addEventListener('click', function () {
                var p = codigoPendente;
                if (!p) { esconderCodigo(); return; }
                var botao = $('btn-codigo-ok');
                botao.disabled = true;
                p.salvar().then(function (ok) {
                    botao.disabled = false;
                    esconderCodigo();
                    if (ok) UI.toast('Código registrado. Guarde o papel em lugar seguro.');
                    else UI.toast('Não foi possível registrar o código. Gere outro em "Minha conta".', 'erro');
                });
            });
            $('btn-novo-codigo').classList.toggle('hidden', A.Servidor.ativo);
            $('btn-novo-codigo').addEventListener('click', function () { UI.fecharModais(); mostrarCodigo(true); });
            $('form-esqueci').addEventListener('submit', function (e) {
                e.preventDefault();
                var form = e.target;
                var nova = $('esq-senha').value;
                if (nova !== $('esq-senha2').value) { UI.erroForm('esq-erro', 'As senhas não conferem.'); return; }
                ocupado(form, true);
                A.Sessao.redefinirSenha($('esq-usuario').value, $('esq-codigo').value, nova).then(function (r) {
                    ocupado(form, false);
                    UI.erroForm('esq-erro', r.ok ? '' : r.msg);
                    if (!r.ok) return;
                    form.reset();
                    mostrarFormulario('login');
                    UI.toast('Senha redefinida. Entre com a nova senha.');
                });
            });


            /* ---- Troca obrigatória de senha ---- */
            $('form-troca').addEventListener('submit', function (e) {
                e.preventDefault();
                var form = e.target;
                var u = A.Sessao.usuarioAtual();
                if (!u) { Acesso.exibir(); return; }
                var nova = $('troca-senha').value;
                var erro = A.Seguranca.validarSenhaForte(nova, u.login) || (nova !== $('troca-senha2').value ? 'As senhas não conferem.' : '');
                UI.erroForm('troca-erro', erro);
                if (erro) return;
                ocupado(form, true);
                gravarNovaSenha(u, nova).then(function () {
                    ocupado(form, false);
                    form.reset();
                    UI.toast('Senha alterada. Bem-vindo(a)!');
                    A.App.atualizarEstado('painel');
                    mostrarCodigo();
                });
            });

            /* ---- Minha conta (modal) ---- */
            var abrirConta = function () {
                var u = A.Sessao.usuarioAtual();
                if (!u) return;
                $('form-conta').reset();
                UI.erroForm('conta-erro', '');
                $('conta-ultimo').textContent = u.ultimoLoginAnterior ? 'Seu login anterior foi em ' + UI.Datas.dataHora(u.ultimoLoginAnterior) + '.' : '';
                A.App.fecharMenuMobile();
                UI.abrirModal('modal-conta');
            };
            $('btn-conta').addEventListener('click', abrirConta);
            $('btn-trocar-padrao').addEventListener('click', abrirConta);
            $('btn-conta-m').addEventListener('click', abrirConta);

            $('form-conta').addEventListener('submit', function (e) {
                e.preventDefault();
                var form = e.target;
                var u = A.Sessao.usuarioAtual();
                if (!u || !A.Sessao.exigir('senha.propria')) return;
                var atual = $('conta-atual').value, nova = $('conta-nova').value;
                var erro = A.Seguranca.validarSenhaForte(nova, u.login) || (nova !== $('conta-nova2').value ? 'As senhas não conferem.' : '');
                if (!erro && nova === atual) erro = 'A nova senha deve ser diferente da atual.';
                UI.erroForm('conta-erro', erro);
                if (erro) return;
                ocupado(form, true);
                A.Seguranca.verificarSenha(atual, u).then(function (ok) {
                    if (!ok) { ocupado(form, false); UI.erroForm('conta-erro', 'Senha atual incorreta.'); return null; }
                    return gravarNovaSenha(u, nova).then(function () {
                        ocupado(form, false);
                        UI.fecharModais();
                        A.App.atualizarEstado();
                        UI.toast('Senha alterada.');
                    });
                });
            });

            /* ---- Botões "mostrar senha" ---- */
            document.querySelectorAll('.mostrar-senha').forEach(function (b) {
                b.addEventListener('click', function () {
                    var campo = $(b.dataset.alvo);
                    var mostrar = campo.type === 'password';
                    campo.type = mostrar ? 'text' : 'password';
                    b.innerHTML = '<i class="' + (mostrar ? 'ri-eye-off-line' : 'ri-eye-line') + ' text-lg"></i>';
                    b.setAttribute('aria-label', mostrar ? 'Ocultar senha' : 'Mostrar senha');
                });
            });
        }
    };

    A.Telas = A.Telas || {};
    A.Telas.acesso = Acesso;
    A.gravarNovaSenha = gravarNovaSenha;
})(window);
