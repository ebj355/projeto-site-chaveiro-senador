// Página de dicas e perguntas: monta o conteúdo a partir do JSON publicado (ou do que o painel entrega), com busca, filtros e abertura pelo endereço.
// Todo texto entra por textContent (nunca innerHTML).

(function () {
    'use strict';

    var raiz = document.querySelector('[data-pg]');
    if (!raiz) return;

    var Dados = window.FaqDicasDados;
    var tipo = raiz.hasAttribute('data-pg-exclusivo') ? 'faq' : 'dica';
    var TAGS = ['a', 'b', 'br', 'details', 'div', 'em', 'h5', 'i', 'li', 'ol', 'p', 'span', 'strong', 'summary', 'table', 'tbody', 'td', 'th', 'thead', 'tr', 'ul'];
    var LEGADO_ICONES = { 'ri-alarm-warning-fill': 'ri-cs-sirene', 'ri-car-fill': 'ri-cs-carro', 'ri-shield-keyhole-fill': 'ri-cs-fechadura-porta', 'ri-store-2-fill': 'ri-cs-orcamento', 'ri-key-2-line': 'ri-cs-chave', 'ri-car-line': 'ri-cs-chave-codificada', 'ri-shield-check-line': 'ri-cs-cofre' };
    var categoriaSelecionada = 'todas';
    var aplicarFiltros = null;
    var abrirAncora = null;

    // Escreve um texto no elemento, de forma segura.
    function texto(elemento, valor) {
        elemento.textContent = valor || '';
        return elemento;
    }

    // Cria um elemento com classe e texto.
    function elemento(tag, classe, valor) {
        var el = document.createElement(tag);
        if (classe) el.className = classe;
        if (valor !== undefined) texto(el, valor);
        return el;
    }

    // Monta o corpo de um post (parágrafos, listas e links permitidos).
    function montarCorpo(container, item) {
        if (item.bodyTree) {
            function montarNos(nos, pai) {
                nos.forEach(function (no) {
                    if (Object.prototype.hasOwnProperty.call(no, 'text')) {
                        pai.appendChild(document.createTextNode(no.text));
                        return;
                    }
                    if (TAGS.indexOf(no.tag) === -1) return;
                    var filho = document.createElement(no.tag);
                    Object.keys(no.attrs).forEach(function (nome) {
                        if (nome === 'class') filho.className = no.attrs[nome];
                        if (nome === 'id') filho.id = no.attrs[nome];
                        if (nome === 'open' && no.tag === 'details') filho.open = true;
                        if (nome === 'href' && no.tag === 'a') filho.setAttribute('href', no.attrs[nome]);
                        if (nome === 'target' && no.tag === 'a' && no.attrs[nome] === '_blank') {
                            filho.target = '_blank';
                            filho.rel = 'noopener noreferrer';
                        }
                    });
                    montarNos(no.children, filho);
                    pai.appendChild(filho);
                });
            }
            montarNos(item.bodyTree, container);
            return;
        }
        container.appendChild(elemento('p', '', item.body));
    }

    // Monta a página inteira (assuntos, posts e fotos).
    function montarConteudo(conteudo) {
        if (!Dados || !Dados.validar(conteudo)) return false;
        var abertas = {};
        raiz.querySelectorAll('details[data-pg-item][open]').forEach(function (item) { abertas[item.id] = true; });
        var categorias = conteudo.categorias.filter(function (c) { return c.kind === tipo; })
            .sort(function (a, b) { return a.order - b.order; });
        var botoes = raiz.querySelector('.pg-cats');
        var resultados = raiz.querySelector('[data-pg-resultados]');
        if (!botoes || !resultados) return false;

        botoes.textContent = '';
        resultados.textContent = '';

        categorias.forEach(function (categoria) {
            var itens = conteudo.itens.filter(function (item) { return item.categoryId === categoria.id; })
                .sort(function (a, b) { return a.order - b.order; });
            var quantidade = itens.length;
            var rotulo = tipo === 'faq'
                ? (quantidade === 1 ? 'pergunta' : 'perguntas')
                : (quantidade === 1 ? 'dica' : 'dicas');
            var botao = elemento('button', 'pg-cat cat-' + categoria.theme);
            botao.type = 'button';
            botao.setAttribute('data-pg-chip', categoria.id);
            botao.setAttribute('aria-pressed', 'false');
            var icone = elemento('span', 'pg-cat-ico');
            var iconeI = elemento('i', LEGADO_ICONES[categoria.icon] || categoria.icon);
            iconeI.setAttribute('aria-hidden', 'true');
            icone.appendChild(iconeI);
            var rotuloCategoria = elemento('span', 'pg-cat-txt');
            rotuloCategoria.appendChild(elemento('span', 'pg-cat-nome', categoria.name));
            rotuloCategoria.appendChild(elemento('span', 'pg-cat-qtd', quantidade + ' ' + rotulo));
            botao.appendChild(icone);
            botao.appendChild(rotuloCategoria);
            botoes.appendChild(botao);

            var grupo = elemento('div', 'pg-grupo cat-' + categoria.theme);
            grupo.setAttribute('data-pg-grupo', '');
            grupo.setAttribute('data-cat', categoria.id);
            grupo.setAttribute('role', 'group');
            grupo.setAttribute('aria-labelledby', 'g-' + categoria.id);
            var topo = elemento('div', 'pg-grupo-tit');
            var iconeTopo = elemento('span', 'pg-grupo-ico');
            var iconeTopoI = elemento('i', LEGADO_ICONES[categoria.icon] || categoria.icon);
            iconeTopoI.setAttribute('aria-hidden', 'true');
            iconeTopo.appendChild(iconeTopoI);
            var nomeTopo = elemento('div');
            var titulo = elemento('h2', '', categoria.name);
            titulo.id = 'g-' + categoria.id;
            nomeTopo.appendChild(titulo);
            nomeTopo.appendChild(elemento('p', '', categoria.description));
            topo.appendChild(iconeTopo);
            topo.appendChild(nomeTopo);
            topo.appendChild(elemento('span', 'pg-grupo-qtd', quantidade + ' ' + rotulo));
            grupo.appendChild(topo);

            var lista = elemento('div', tipo === 'faq' ? 'pg-lista' : 'pg-grade');
            itens.forEach(function (item) {
                var cartao;
                var corpo;
                if (tipo === 'faq') {
                    cartao = elemento('details', 'pg-q');
                    cartao.id = item.anchor || 'faq-' + item.id;
                    cartao.open = !!abertas[cartao.id];
                    cartao.setAttribute('data-pg-item', '');
                    cartao.setAttribute('data-cat', categoria.id);
                    var resumo = elemento('summary');
                    resumo.appendChild(elemento('span', '', item.title));
                    var seta = elemento('i', 'ri-arrow-down-s-line');
                    seta.setAttribute('aria-hidden', 'true');
                    resumo.appendChild(seta);
                    corpo = elemento('div', 'pg-resp');
                    cartao.appendChild(resumo);
                    cartao.appendChild(corpo);
                } else {
                    cartao = elemento('article', 'pg-dica');
                    cartao.setAttribute('data-pg-item', '');
                    cartao.setAttribute('data-cat', categoria.id);
                    cartao.appendChild(elemento('h3', '', item.title));
                    if (item.summary) {
                        var linhaResumo = elemento('p', 'pg-resumo');
                        linhaResumo.appendChild(elemento('strong', '', 'Em resumo:'));
                        linhaResumo.appendChild(document.createTextNode(' ' + item.summary));
                        cartao.appendChild(linhaResumo);
                    }
                    corpo = elemento('div', 'pg-dica-texto');
                    cartao.appendChild(corpo);
                }
                montarCorpo(corpo, item);
                lista.appendChild(cartao);
            });
            grupo.appendChild(lista);
            resultados.appendChild(grupo);
        });

        if (!categorias.length) {
            resultados.appendChild(elemento('p', 'pg-sem-categorias', 'Ainda não há conteúdo publicado nesta página.'));
        }
        if (categoriaSelecionada !== 'todas' && !categorias.some(function (c) { return c.id === categoriaSelecionada; })) {
            categoriaSelecionada = 'todas';
        }
        if (aplicarFiltros) aplicarFiltros();
        if (abrirAncora) abrirAncora();
        return true;
    }

    // Liga a busca, os filtros e a abertura por âncora.
    function iniciarInteracoes() {
        var campo = raiz.querySelector('[data-pg-busca]');
        var contagem = raiz.querySelector('[data-pg-contagem]');
        var vazio = raiz.querySelector('[data-pg-vazio]');
        var resultados = raiz.querySelector('[data-pg-resultados]');
        var exclusivo = raiz.hasAttribute('data-pg-exclusivo');
        var singular = raiz.getAttribute('data-pg-singular') || 'item';
        var plural = raiz.getAttribute('data-pg-plural') || 'itens';

        function normalizar(textoOriginal) {
            textoOriginal = (textoOriginal || '').toLowerCase();
            if (textoOriginal.normalize) textoOriginal = textoOriginal.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            return textoOriginal;
        }

        function aplicar() {
            var termos = normalizar(campo ? campo.value : '').split(/\s+/).filter(Boolean).map(function (termo) {
                return termo.length > 4 ? termo.slice(0, -1) : termo;
            });
            var visiveis = 0;
            var ultimo = null;
            var itens = Array.prototype.slice.call(raiz.querySelectorAll('[data-pg-item]'));

            itens.forEach(function (item) {
                var daCategoria = categoriaSelecionada === 'todas' || item.getAttribute('data-cat') === categoriaSelecionada;
                var doTexto = termos.every(function (termo) { return normalizar(item.textContent).indexOf(termo) !== -1; });
                var mostrar = daCategoria && doTexto;
                item.hidden = !mostrar;
                var cartao = raiz.querySelector('[data-pg-card="' + item.id + '"]');
                if (cartao) cartao.hidden = !mostrar;
                if (mostrar) { visiveis++; ultimo = item; }
            });

            Array.prototype.forEach.call(raiz.querySelectorAll('[data-pg-grupo]'), function (grupo) {
                grupo.hidden = !grupo.querySelector('[data-pg-item]:not([hidden])');
            });

            if (contagem) {
                var nome = termos.length
                    ? (visiveis === 1 ? 'resultado' : 'resultados')
                    : (visiveis === 1 ? singular : plural);
                contagem.textContent = visiveis + ' ' + nome;
            }
            if (vazio) vazio.hidden = visiveis !== 0;
            Array.prototype.forEach.call(raiz.querySelectorAll('[data-pg-todas]'), function (botao) {
                botao.hidden = categoriaSelecionada === 'todas' && !termos.length;
            });
            if (exclusivo && termos.length && visiveis === 1 && ultimo && ultimo.tagName === 'DETAILS') ultimo.open = true;
        }

        function escolher(nova) {
            categoriaSelecionada = nova;
            Array.prototype.forEach.call(raiz.querySelectorAll('[data-pg-chip]'), function (chip) {
                var ativo = chip.getAttribute('data-pg-chip') === categoriaSelecionada;
                chip.classList.toggle('ativo', ativo);
                chip.setAttribute('aria-pressed', ativo ? 'true' : 'false');
            });
            aplicar();
        }

        if (campo) {
            campo.addEventListener('input', aplicar);
            campo.addEventListener('keydown', function (evento) {
                if (evento.key === 'Escape' && campo.value) { campo.value = ''; aplicar(); }
            });
        }

        raiz.addEventListener('click', function (evento) {
            var alvo = evento.target;
            var chip = alvo.closest && alvo.closest('[data-pg-chip]');
            var limpar = alvo.closest && alvo.closest('[data-pg-limpar]');
            if (chip) {
                var quer = chip.getAttribute('data-pg-chip');
                escolher(quer === categoriaSelecionada ? 'todas' : quer);
                if (categoriaSelecionada !== 'todas' && resultados && window.innerWidth < 1024) {
                    resultados.scrollIntoView({
                        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                        block: 'start'
                    });
                }
            } else if (limpar) {
                if (campo) campo.value = '';
                escolher('todas');
            }
        });

        if (exclusivo) {
            raiz.addEventListener('toggle', function (evento) {
                var item = evento.target;
                if (!item.matches || !item.matches('details[data-pg-item]') || !item.open) return;
                raiz.querySelectorAll('details[data-pg-item][open]').forEach(function (outro) {
                    if (outro !== item) outro.open = false;
                });
            }, true);
        }

        abrirAncora = function () {
            var alvo = location.hash && document.getElementById(location.hash.slice(1));
            if (alvo && raiz.contains(alvo) && alvo.hasAttribute('data-pg-item')) {
                if (alvo.tagName === 'DETAILS') alvo.open = true;
                alvo.scrollIntoView();
            }
        };
        aplicarFiltros = aplicar;
        aplicar();
        abrirAncora();
    }

    iniciarInteracoes();
    if (raiz.hasAttribute('data-pg-estatico')) return;

    var endpoint = 'api/painel.php?acao=faq-dicas';
    fetch(endpoint, { method: 'HEAD', cache: 'no-store' })
        .then(function (sonda) {
            if (sonda.status !== 204) return null;
            return fetch(endpoint, { cache: 'no-store' });
        }, function () { return null; })
        .then(function (resposta) {
            if (resposta) return resposta;
            // Sem servidor: usa o arquivo enviado pelo botão "Publicar no site" do painel (se existir).
            return fetch('assets/js/faq-dicas-publicado.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? { ok: true, json: function () { return r.json().then(function (c) { return { conteudo: c }; }); } } : null; }, function () { return null; });
        })
        .then(function (resposta) {
            if (!resposta) return null;
            if (!resposta.ok) throw new Error('O conteúdo publicado não pôde ser consultado.');
            return resposta.json();
        })
        .then(function (resposta) {
            if (!resposta) return;
            if (resposta.conteudo && !montarConteudo(resposta.conteudo)) {
                throw new Error('O conteúdo publicado de FAQ e dicas está inválido.');
            }
        })
        .catch(function (erro) {
            console.error('FAQ e dicas:', erro.message || erro);
        });
})();
