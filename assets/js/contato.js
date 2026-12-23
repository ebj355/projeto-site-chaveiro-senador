// Botões de ligar, WhatsApp e e-mail: o telefone e o e-mail não ficam escritos na página; o clique pede o link ao contato.php (que confere o pedido) e abre o resultado.
(function () {
    'use strict';

    var SERVIDOR = new URL('../../contato.php', document.currentScript.src).href;

    // Mostra um aviso na tela quando não foi possível abrir o contato.
    function avisar() {
        var p = document.createElement('p');
        p.setAttribute('role', 'alert');
        p.textContent = 'Não foi possível abrir o contato agora. Tente de novo em instantes.';
        p.style.cssText = 'position:fixed;left:16px;right:16px;bottom:88px;z-index:9999;margin:0 auto;max-width:420px;padding:14px 16px;border-radius:12px;background:#10261a;color:#fff;text-align:center';
        document.body.appendChild(p);
        setTimeout(function () { p.remove(); }, 6000);
    }

    document.addEventListener('click', function (evento) {
        var a = evento.target && evento.target.closest ? evento.target.closest('a[data-c]') : null;
        if (!a) return;

        var tipo = a.getAttribute('data-c');
        if (tipo !== 'ligar' && tipo !== 'whats' && tipo !== 'email') return;
        evento.preventDefault();

        var novaAba = a.getAttribute('target') === '_blank';
        var aba = novaAba ? window.open('', '_blank') : null;
        if (aba) aba.opener = null;

        var corpo = new URLSearchParams({ c: tipo, t: a.getAttribute('data-t') || '' });

        fetch(SERVIDOR, { method: 'POST', headers: { 'X-Contato': '1' }, body: corpo, cache: 'no-store' })
            .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('falha')); })
            .then(function (d) {
                if (!d || typeof d.url !== 'string') throw new Error('resposta inválida');
                if (aba) aba.location.href = d.url;
                else window.location.href = d.url;
            })
            .catch(function () { if (aba) aba.close(); avisar(); });
    });
})();
