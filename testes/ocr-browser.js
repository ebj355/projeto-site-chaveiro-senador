'use strict';

(async function () {
    var status = document.getElementById('ocr-status');
    var base = new URL('../admin/assets/ocr/', document.baseURI).href;
    var worker = await Tesseract.createWorker('eng', 1, {
        workerPath: base + 'worker.min.js',
        corePath: base + 'core/',
        langPath: base + 'lang',
        gzip: true,
        cacheMethod: 'none'
    });
    try {
        await worker.setParameters({
            tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
            tessedit_pageseg_mode: '7',
            user_defined_dpi: '300'
        });
        var fixtures = [
            ['ABC1234', 'fixtures/placa-antiga.png'],
            ['ABC1D23', 'fixtures/placa-mercosul.png']
        ];
        for (var i = 0; i < fixtures.length; i++) {
            var imagem = new Image();
            imagem.src = fixtures[i][1];
            await imagem.decode();
            var resultado = await worker.recognize(imagem);
            var placa = Admin.OCRPlaca.extrairPlaca(resultado.data.text);
            if (placa !== fixtures[i][0] || resultado.data.confidence < 70) {
                throw new Error('Falha em ' + fixtures[i][0] + ': ' + resultado.data.text + ' (' + resultado.data.confidence + '%)');
            }
        }
        status.textContent = 'APROVADO: worker, modelo e OCR local reconheceram placas antiga e Mercosul.';
    } finally {
        await worker.terminate();
    }
})().catch(function (erro) {
    document.getElementById('ocr-status').textContent = 'FALHOU: ' + erro.message;
    console.error(erro);
});
