// Validação do conteúdo de dicas e perguntas (categorias, posts, links e texto). Usada pelo painel e pelo site, e nos testes em Node.
(function (raiz, factory) {
    'use strict';
    var api = factory();
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else raiz.FaqDicasDados = api;
})(typeof window !== 'undefined' ? window : this, function () {
    'use strict';

    var TEMAS = ['emergencia', 'automotivo', 'fechaduras', 'atendimento', 'chaves', 'carro', 'seguranca'];
    var TAGS = ['a', 'b', 'br', 'details', 'div', 'em', 'h5', 'i', 'li', 'ol', 'p', 'span', 'strong', 'summary', 'table', 'tbody', 'td', 'th', 'thead', 'tr', 'ul'];
    var ID = /^[a-zA-Z0-9_-]{1,60}$/;

    // Aceita só link http, https, tel ou mailto (ou caminho do próprio site); começar com // é recusado.
    function urlSegura(valor) {
        try {
            if (valor.indexOf('//') === 0) return false;
            return ['http:', 'https:', 'tel:', 'mailto:'].indexOf(new URL(valor, 'https://local.invalid/').protocol) !== -1;
        } catch (e) {
            return false;
        }
    }

    // Confere a árvore de blocos do post (profundidade, tamanho e tipos permitidos).
    function arvoreValida(nos, profundidade, contador) {
        if (!Array.isArray(nos) || profundidade > 24) return false;
        for (var n = 0; n < nos.length; n++) {
            var no = nos[n];
            contador.total++;
            if (contador.total > 4000 || !no || typeof no !== 'object' || Array.isArray(no)) return false;
            if (Object.prototype.hasOwnProperty.call(no, 'text')) {
                if (Object.keys(no).length !== 1 || typeof no.text !== 'string' || no.text.length > 25000) return false;
                continue;
            }
            if (typeof no.tag !== 'string' || TAGS.indexOf(no.tag) < 0 || !no.attrs || typeof no.attrs !== 'object' || Array.isArray(no.attrs)) return false;
            if (!arvoreValida(no.children, profundidade + 1, contador)) return false;
            var chaves = Object.keys(no.attrs);
            for (var a = 0; a < chaves.length; a++) {
                var nome = chaves[a];
                var valor = no.attrs[nome];
                if (nome === 'class' && typeof valor === 'string' && /^[a-zA-Z0-9 _-]{1,120}$/.test(valor)) continue;
                if (nome === 'id' && typeof valor === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(valor)) continue;
                if (nome === 'href' && no.tag === 'a' && typeof valor === 'string' && valor.length <= 2048 && urlSegura(valor)) continue;
                if (nome === 'target' && no.tag === 'a' && valor === '_blank') continue;
                if (nome === 'open' && no.tag === 'details' && valor === true) continue;
                return false;
            }
        }
        return true;
    }

    // Confere o conteúdo inteiro e diz se pode ser usado.
    function validar(conteudo) {
        if (!conteudo || conteudo.versao !== 1 || !Array.isArray(conteudo.categorias) || !Array.isArray(conteudo.itens)) return false;
        if (conteudo.categorias.length > 80 || conteudo.itens.length > 500) return false;

        var ids = Object.create(null);
        var categorias = Object.create(null);
        var ancoras = Object.create(null);

        for (var c = 0; c < conteudo.categorias.length; c++) {
            var categoria = conteudo.categorias[c];
            if (!categoria || typeof categoria.id !== 'string' || !ID.test(categoria.id) || ids[categoria.id]) return false;
            if (categoria.kind !== 'faq' && categoria.kind !== 'dica') return false;
            if (typeof categoria.name !== 'string' || !categoria.name.trim() || categoria.name.length > 80) return false;
            if (typeof categoria.description !== 'string' || categoria.description.length > 300) return false;
            if (TEMAS.indexOf(categoria.theme) < 0 || !/^ri-[a-z0-9-]{1,60}$/.test(categoria.icon || '')) return false;
            if (!Number.isInteger(categoria.order) || categoria.order < 0) return false;
            ids[categoria.id] = true;
            categorias[categoria.id] = categoria.kind;
        }

        for (var i = 0; i < conteudo.itens.length; i++) {
            var item = conteudo.itens[i];
            if (!item || typeof item.id !== 'string' || !ID.test(item.id) || ids[item.id]) return false;
            if (typeof item.categoryId !== 'string' || !Object.prototype.hasOwnProperty.call(categorias, item.categoryId)) return false;
            if (typeof item.title !== 'string' || !item.title.trim() || item.title.length > 160) return false;
            if (typeof item.summary !== 'string' || item.summary.length > 500) return false;
            if (typeof item.body !== 'string' || !item.body.trim() || item.body.length > 25000) return false;
            if (item.bodyTree !== null && !arvoreValida(item.bodyTree, 0, { total: 0 })) return false;
            if (typeof item.anchor !== 'string' || item.anchor.length > 60 || (item.anchor && !/^faq-[a-zA-Z0-9_-]{1,55}$/.test(item.anchor))) return false;
            if (item.anchor && (categorias[item.categoryId] !== 'faq' || ancoras[item.anchor])) return false;
            if (item.image !== undefined && item.image !== null && (typeof item.image !== 'object' || typeof item.image.src !== 'string' || !/^(imagens\/[a-zA-Z0-9._-]{1,120}\.(webp|jpg|jpeg|png|avif)|data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+\/=]{20,420000})$/i.test(item.image.src) || typeof item.image.alt !== 'string' || item.image.alt.length > 200)) return false;
            if (!Number.isInteger(item.order) || item.order < 0) return false;
            if (categorias[item.categoryId] === 'faq' && item.summary) return false;
            ids[item.id] = true;
            if (item.anchor) ancoras[item.anchor] = true;
        }
        return true;
    }

    return { TEMAS: TEMAS.slice(), validar: validar };
});
