/** QR.JS - endereços públicos e janela com o QR Code (biblioteca local, sem internet). */
(function (raiz) {
    'use strict';
    const A = raiz.Admin;
    const DOMINIO = 'https://chaveirosenador.com.br/';

    function enderecoPublico(arquivo) {
        const local = ['localhost', '127.0.0.1', '[::1]', ''].includes(raiz.location.hostname) || !raiz.location.protocol.startsWith('http');
        return new URL(arquivo, local ? DOMINIO : new URL('../', raiz.location.href)).href;
    }

    /** Imagem (data:) do QR Code para o texto; null se for grande demais. */
    function imagem(texto) {
        try {
            const qr = raiz.qrcode(0, 'M');
            qr.addData(texto);
            qr.make();
            return qr.createDataURL(6, 12);
        } catch (e) { return null; }
    }

    function mostrar(titulo, url, nota) {
        const src = imagem(url);
        if (!src) { A.UI.toast('Conteúdo grande demais para um QR Code. Divida o orçamento.', 'erro'); return; }
        const criar = (tag, props) => Object.assign(document.createElement(tag), props);
        const janela = criar('dialog', { className: 'qr-janela' });
        const link = criar('a', { href: url, target: '_blank', rel: 'noopener', textContent: 'Abrir o link' });
        const baixar = criar('a', { href: src, download: 'qrcode.gif', textContent: 'Baixar imagem', className: 'btn btn-secundario' });
        const fechar = criar('button', { type: 'button', textContent: 'Fechar', className: 'btn btn-primario', onclick: () => janela.close() });
        const botoes = criar('div', { className: 'qr-botoes' });
        botoes.append(baixar, fechar);
        janela.append(criar('h2', { textContent: titulo }), criar('img', { src, alt: 'QR Code: ' + titulo }), link, criar('p', { textContent: nota || '' }), botoes);
        janela.addEventListener('close', () => janela.remove());
        document.body.appendChild(janela);
        janela.showModal();
    }

    A.QR = { enderecoPublico, imagem, mostrar };
})(window);
