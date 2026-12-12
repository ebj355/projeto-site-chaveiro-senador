'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createWorker } = require('tesseract.js');
const Regras = require('../admin/js/nucleo/regras-estacionamento.js');

global.Admin = { Regras };
const OCR = require('../admin/js/nucleo/ocr-placa.js');

const raiz = path.resolve(__dirname, '..');

async function main() {
    assert.equal(OCR.extrairPlaca('Placa: ABC-1234'), 'ABC1234');
    assert.equal(OCR.extrairPlaca('A B C 1 2 3 4'), 'ABC1234');
    assert.equal(OCR.extrairPlaca('ABC1D23'), 'ABC1D23');
    assert.equal(OCR.extrairPlaca('ABC1234 XYZ5678'), '');

    const estavel = new OCR.LeitorEstavel(70, 3);
    assert.equal(estavel.adicionar('ABC1234', 90).estavel, false);
    assert.equal(estavel.adicionar('ABC1234', 90).estavel, false);
    assert.equal(estavel.adicionar('ABC1234', 90).estavel, true);

    const reiniciado = new OCR.LeitorEstavel(70, 3);
    reiniciado.adicionar('ABC1D23', 90);
    assert.equal(reiniciado.adicionar('ABC1D23', 60).leituras, 0);
    reiniciado.adicionar('ABC1D23', 90);
    assert.equal(reiniciado.adicionar('ABC1234', 90).leituras, 1);

    const worker = await createWorker('eng', 1, {
        langPath: path.join(raiz, 'node_modules', '@tesseract.js-data', 'eng', '4.0.0'),
        corePath: path.join(raiz, 'node_modules', 'tesseract.js-core'),
        cacheMethod: 'none'
    });
    try {
        await worker.setParameters({
            tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
            tessedit_pageseg_mode: '7',
            user_defined_dpi: '300'
        });
        for (const [placa, fixture] of [
            ['ABC1234', 'placa-antiga.png'],
            ['ABC1D23', 'placa-mercosul.png']
        ]) {
            const imagem = fs.readFileSync(path.join(__dirname, 'fixtures', fixture));
            const resultado = await worker.recognize(imagem);
            const lida = OCR.extrairPlaca(resultado.data.text);
            assert.equal(lida, placa, 'OCR da placa sintética ' + placa + ': ' + JSON.stringify(resultado.data.text));
            assert.ok(resultado.data.confidence >= 70, 'Confiança insuficiente para ' + placa + ': ' + resultado.data.confidence);
        }
    } finally {
        await worker.terminate();
    }
    console.log('OCR placa: formatos antigo/Mercosul, confiança, leituras estáveis e 2 imagens sintéticas aprovados.');
}

main().catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
});
