/* =====================================================================
   LIMITADOR DE TENTATIVAS — Chaveiro Senador
   ---------------------------------------------------------------------
   Faz no navegador o que o servidor faz:
     - limite de ações sensíveis (ex.: exportar auditoria 10x em 10 min);
     - ações registradas na auditoria quando aplicável.

   LIMITE HONESTO: o estado fica no localStorage. Quem abre o DevTools no
   computador pode zerar o contador. Serve para conter erro e tentativa
   casual de funcionário. Contra ataque de verdade só o limitador do
   servidor (api/painel.php).

   Carregue ANTES de sessao.js:
     <script src="js/nucleo/limitador.js"></script>
   ===================================================================== */
(function (global) {
    'use strict';

    var CHAVE = 'chaveiro.limitador.v1';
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
        acaoSensivelPermitida: acaoSensivelPermitida,
        _definirArmazenamento: function (a) { armazenamento = a; }, // testes
    };
})(typeof window !== 'undefined' ? window : globalThis);
