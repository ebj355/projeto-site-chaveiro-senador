'use strict';

const assert = require('node:assert/strict');
const { validar } = require('../assets/js/faq-dicas-dados.js');

const base = {
    versao: 1,
    categorias: [{
        id: 'seguranca',
        kind: 'dica',
        name: 'Segurança',
        description: 'Orientações para a casa.',
        theme: 'seguranca',
        icon: 'ri-shield-check-line',
        order: 0
    }],
    itens: [{
        id: 'dica-1',
        categoryId: 'seguranca',
        title: 'Revisar a fechadura',
        summary: 'Faça uma revisão periódica.',
        body: 'Observe folgas e ruídos.',
        bodyTree: null,
        anchor: '',
        order: 0
    }]
};

assert.equal(validar(base), true);
assert.equal(validar({ ...base, itens: [{ ...base.itens[0], categoryId: 'ausente' }] }), false);
assert.equal(validar({ ...base, categorias: [{ ...base.categorias[0], name: ' ' }] }), false);
assert.equal(validar({ ...base, itens: [{ ...base.itens[0], bodyTree: [{ tag: 'p', attrs: {}, children: [{ text: 'Seguro.' }] }] }] }), true);
assert.equal(validar({ ...base, itens: [{ ...base.itens[0], bodyTree: [{ tag: 'img', attrs: { onerror: 'alert(1)' }, children: [] }] }] }), false);
assert.equal(validar({ ...base, itens: [{ ...base.itens[0], bodyTree: [{ tag: 'a', attrs: { href: 'javascript:alert(1)' }, children: [{ text: 'link' }] }] }] }), false);
assert.equal(validar({ ...base, itens: [{ ...base.itens[0], anchor: 'faq-1' }] }), false);

console.log('FAQ e dicas: validação dos dados OK');
