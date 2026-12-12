/* =====================================================================
   LIMITADOR DE TENTATIVAS — Chaveiro Senador
   ---------------------------------------------------------------------
   Faz no navegador o que o estética faz no servidor:
     - bloqueio de login por usuário após 5 senhas erradas, com
       escalonamento 5 min -> 15 min -> 60 min (igual ao texto da tela
       Configurações);
     - limite de ações sensíveis (ex.: exportar auditoria 10x em 10 min);
     - tudo registrado na auditoria (login_falha / login_bloqueado /
       login_sucesso).

   LIMITE HONESTO: o estado fica no localStorage. Quem abre o DevTools no
   computador pode zerar o contador. Serve para conter erro e tentativa
   casual de funcionário. Contra ataque de verdade só o limitador do
   servidor (backend/includes/seguranca-servidor.php).

   Carregue ANTES de sessao.js:
     <script src="js/nucleo/limitador.js"></script>
   ===================================================================== */
(function (global) {
    'use strict';

    var CHAVE = 'chaveiro.limitador.v1';
    var MAX_FALHAS = 5;
    var ESCALA_MIN = [5, 15, 60]; // minutos de bloqueio a cada nova rodada de 5 erros
    var ZERAR_APOS_MS = 24 * 60 * 60 * 1000; // 24 h sem erro: volta ao nível 0
    var MAX_USUARIOS = 200; // não deixa o estado crescer sem limite

    /* ------------------------------------------------ armazenamento */
    var armazenamento = {
        ler: function () {
            try {
                var o = JSON.parse(global.localStorage.getItem(CHAVE) || '{}');
                return o && typeof o === 'object' ? o : {};
            } catch (e) {
                return {};
            }
        },
        gravar: function (estado) {
            try {
                global.localStorage.setItem(CHAVE, JSON.stringify(estado));
            } catch (e) {
                /* sem espaço / modo privado: segue sem persistir */
            }
        },
    };

    function carregar() {
        var s = armazenamento.ler();
        if (!s.usuarios || typeof s.usuarios !== 'object') s.usuarios = {};
        if (!s.acoes || typeof s.acoes !== 'object') s.acoes = {};
        return s;
    }

    function chaveUsuario(u) {
        return String(u == null ? '' : u).trim().toLowerCase().slice(0, 30);
    }

    function podar(s) {
        var nomes = Object.keys(s.usuarios);
        if (nomes.length <= MAX_USUARIOS) return;
        nomes
            .sort(function (a, b) { return (s.usuarios[a].ultima || 0) - (s.usuarios[b].ultima || 0); })
            .slice(0, nomes.length - MAX_USUARIOS)
            .forEach(function (n) { delete s.usuarios[n]; });
    }

    function audit(acao, detalhe, usuario) {
        if (global.Auditoria && typeof global.Auditoria.registrar === 'function') {
            return Promise.resolve(global.Auditoria.registrar(acao, detalhe, usuario)).catch(function () {});
        }
        return Promise.resolve();
    }

    /* ----------------------------------------------------- LOGIN */
    /** Chame ANTES de conferir a senha. */
    function verificarLogin(usuario) {
        var e = carregar().usuarios[chaveUsuario(usuario)];
        var agora = Date.now();
        if (e && e.bloqueadoAte > agora) {
            return { permitido: false, restanteMs: e.bloqueadoAte - agora };
        }
        return { permitido: true, restanteMs: 0 };
    }

    /** Chame quando a senha estiver ERRADA. */
    function registrarFalha(usuario) {
        var u = chaveUsuario(usuario);
        var s = carregar();
        var agora = Date.now();
        var e = s.usuarios[u] || { falhas: 0, nivel: 0, bloqueadoAte: 0, ultima: 0 };

        if (e.bloqueadoAte > agora) {
            // já bloqueado: não conta de novo, só registra a insistência
            return audit('login_bloqueado', 'tentativa durante bloqueio', u).then(function () {
                return { bloqueou: true, restanteMs: e.bloqueadoAte - agora };
            });
        }
        if (agora - (e.ultima || 0) > ZERAR_APOS_MS) {
            e.falhas = 0;
            e.nivel = 0;
        }

        e.falhas += 1;
        e.ultima = agora;
        var bloqueou = false;
        var minutos = 0;
        if (e.falhas >= MAX_FALHAS) {
            minutos = ESCALA_MIN[Math.min(e.nivel, ESCALA_MIN.length - 1)];
            e.bloqueadoAte = agora + minutos * 60000;
            e.nivel += 1;
            e.falhas = 0;
            bloqueou = true;
        }
        s.usuarios[u] = e;
        podar(s);
        armazenamento.gravar(s);

        var p = bloqueou
            ? audit('login_bloqueado', 'bloqueado por ' + minutos + ' min após ' + MAX_FALHAS + ' senhas erradas', u)
            : audit('login_falha', 'senha incorreta', u);
        return p.then(function () {
            return { bloqueou: bloqueou, restanteMs: bloqueou ? minutos * 60000 : 0 };
        });
    }

    /** Chame quando o login der certo: zera o contador. */
    function registrarSucesso(usuario) {
        var u = chaveUsuario(usuario);
        var s = carregar();
        delete s.usuarios[u];
        armazenamento.gravar(s);
        return audit('login_sucesso', '', u);
    }

    function mensagemBloqueio(restanteMs) {
        var min = Math.max(1, Math.ceil(restanteMs / 60000));
        return 'Muitas tentativas. Aguarde ' + min + (min === 1 ? ' minuto' : ' minutos') + ' e tente de novo.';
    }

    /* ------------------------------------------- AÇÕES SENSÍVEIS */
    /**
     * Permite no máximo `max` execuções dentro de `janelaSeg`; passou disso,
     * bloqueia por `bloqueioSeg`. Cada chamada que retorna true já conta.
     */
    function acaoSensivelPermitida(nome, max, janelaSeg, bloqueioSeg) {
        var s = carregar();
        var agora = Date.now();
        var a = s.acoes[nome] || { ts: [], bloqueadoAte: 0 };
        if (a.bloqueadoAte > agora) return false;
        a.ts = (a.ts || []).filter(function (t) { return agora - t < janelaSeg * 1000; });
        if (a.ts.length >= max) {
            a.bloqueadoAte = agora + bloqueioSeg * 1000;
            s.acoes[nome] = a;
            armazenamento.gravar(s);
            return false;
        }
        a.ts.push(agora);
        s.acoes[nome] = a;
        armazenamento.gravar(s);
        return true;
    }

    global.Limitador = {
        verificarLogin: verificarLogin,
        registrarFalha: registrarFalha,
        registrarSucesso: registrarSucesso,
        mensagemBloqueio: mensagemBloqueio,
        acaoSensivelPermitida: acaoSensivelPermitida,
        _definirArmazenamento: function (a) { armazenamento = a; }, // testes
    };
})(typeof window !== 'undefined' ? window : globalThis);
