/* Contato: o telefone, o WhatsApp e o e-mail NÃO existem neste arquivo nem nas páginas. */
(function () {
    'use strict';

    var SERVIDOR = new URL('../../contato.php', document.currentScript.src).href; // vale em qualquer endereço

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

        // Em nova aba, abre já no clique para o navegador não bloquear como pop-up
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
