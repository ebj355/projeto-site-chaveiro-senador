/**
 * FAQ e Dicas: busca, filtro por assunto e abrir/fechar.
 * Usado por chaveiro-maua.html (FAQ) e chaveiro-diadema.html (Dicas).
 * Sem a busca e os filtros a página continua funcionando: tudo abre e fecha sozinho.
 */
(function () {
    'use strict';

    var raiz = document.querySelector('[data-pg]');
    if (!raiz) return;

    var lista = function (seletor) { return Array.prototype.slice.call(raiz.querySelectorAll(seletor)); };
    var campo = raiz.querySelector('[data-pg-busca]');
    var chips = lista('[data-pg-chip]');
    var itens = lista('[data-pg-item]');
    var grupos = lista('[data-pg-grupo]');
    var contagem = raiz.querySelector('[data-pg-contagem]');
    var vazio = raiz.querySelector('[data-pg-vazio]');
    var limpar = lista('[data-pg-limpar]');
    var todas = lista('[data-pg-todas]');
    var resultados = raiz.querySelector('[data-pg-resultados]');
    var exclusivo = raiz.hasAttribute('data-pg-exclusivo');
    var singular = raiz.getAttribute('data-pg-singular') || 'item';
    var plural = raiz.getAttribute('data-pg-plural') || 'itens';
    var categoria = 'todas';

    /** Minúsculas e sem acento, para "chave codificada" achar "Chave Codificada". */
    function normalizar(texto) {
        texto = (texto || '').toLowerCase();
        if (texto.normalize) texto = texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        return texto;
    }

    itens.forEach(function (item) { item.pgTexto = normalizar(item.textContent); });

    /** Mostra só o que combina com o assunto escolhido e com o que foi digitado. */
    function aplicar() {
        // Palavras com 5 letras ou mais perdem a última (singular/plural, feminino/masculino): "trancada" acha "trancado".
        var termos = normalizar(campo ? campo.value : '').split(/\s+/).filter(Boolean).map(function (termo) {
            return termo.length > 4 ? termo.slice(0, -1) : termo;
        });
        var visiveis = 0;
        var ultimo = null;

        itens.forEach(function (item) {
            var daCategoria = categoria === 'todas' || item.getAttribute('data-cat') === categoria;
            var doTexto = termos.every(function (termo) { return item.pgTexto.indexOf(termo) !== -1; });
            var mostrar = daCategoria && doTexto;
            item.hidden = !mostrar;
            if (mostrar) { visiveis++; ultimo = item; }
        });

        grupos.forEach(function (grupo) {
            grupo.hidden = !grupo.querySelector('[data-pg-item]:not([hidden])');
        });

        if (contagem) {
            var nome = termos.length
                ? (visiveis === 1 ? 'resultado' : 'resultados')
                : (visiveis === 1 ? singular : plural);
            contagem.textContent = visiveis + ' ' + nome;
        }
        if (vazio) vazio.hidden = visiveis !== 0;
        todas.forEach(function (botao) { botao.hidden = categoria === 'todas' && !termos.length; });

        // Achou só uma pergunta? Já abre a resposta.
        if (exclusivo && termos.length && visiveis === 1 && ultimo && ultimo.tagName === 'DETAILS') {
            ultimo.open = true;
        }
    }

    function escolher(nova) {
        categoria = nova;
        chips.forEach(function (chip) {
            var ativo = chip.getAttribute('data-pg-chip') === nova;
            chip.classList.toggle('ativo', ativo);
            chip.setAttribute('aria-pressed', ativo ? 'true' : 'false');
        });
        aplicar();
    }

    // Clicar no assunto mostra só ele; clicar de novo volta a mostrar tudo.
    chips.forEach(function (chip) {
        chip.addEventListener('click', function () {
            var quer = chip.getAttribute('data-pg-chip');
            escolher(quer === categoria ? 'todas' : quer);
            if (categoria !== 'todas' && resultados && window.innerWidth < 1024) {
                resultados.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });

    if (campo) {
        campo.addEventListener('input', aplicar);
        campo.addEventListener('keydown', function (evento) {
            if (evento.key === 'Escape' && campo.value) { campo.value = ''; aplicar(); }
        });
    }

    limpar.forEach(function (botao) {
        botao.addEventListener('click', function () {
            if (campo) campo.value = '';
            escolher('todas');
        });
    });

    // FAQ: abrir uma pergunta fecha a que estava aberta.
    if (exclusivo) {
        itens.forEach(function (item) {
            if (item.tagName !== 'DETAILS') return;
            item.addEventListener('toggle', function () {
                if (!item.open) return;
                itens.forEach(function (outro) { if (outro !== item && outro.open) outro.open = false; });
            });
        });
    }

    // Link direto para uma pergunta (ex.: chaveiro-maua.html#faq-3)
    var alvo = location.hash && document.getElementById(location.hash.slice(1));
    if (alvo && alvo.hasAttribute('data-pg-item')) {
        if (alvo.tagName === 'DETAILS') alvo.open = true;
        alvo.scrollIntoView();
    }

    aplicar();
})();
