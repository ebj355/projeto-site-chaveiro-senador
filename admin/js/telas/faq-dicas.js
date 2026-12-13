/**
 * Gestão das perguntas frequentes e dicas públicas.
 */
(function (raiz) {
    'use strict';

    var A = raiz.Admin;
    var UI = A.UI;
    var Dados = A.Dados;
    var Schema = raiz.FaqDicasDados;
    var CHAVE = Dados.CHAVES.faqDicas;
    var tipo = 'faq';
    var conteudo = null;
    var categoriaEmEdicao = '';
    var itemEmEdicao = '';
    var bloqueado = false;
    var ICONES = {
        emergencia: 'ri-alarm-warning-fill',
        automotivo: 'ri-car-fill',
        fechaduras: 'ri-shield-keyhole-fill',
        atendimento: 'ri-store-2-fill',
        chaves: 'ri-key-2-line',
        carro: 'ri-car-line',
        seguranca: 'ri-shield-check-line'
    };
    var TAGS_IMPORTAVEIS = ['a', 'b', 'br', 'details', 'div', 'em', 'h5', 'i', 'li', 'ol', 'p', 'span', 'strong', 'summary', 'table', 'tbody', 'td', 'th', 'thead', 'tr', 'ul'];

    function $(id) { return document.getElementById(id); }
    function novoConteudo() { return { versao: 1, categorias: [], itens: [] }; }
    function estadoAtual() { return conteudo || novoConteudo(); }
    function porTipo(lista, kind) { return lista.filter(function (item) { return item.kind === kind; }); }

    function mostrarErro(id, mensagem) {
        UI.erroForm(id, mensagem || '');
    }

    function opcoesDeCategoria(categorias, selecionada) {
        var select = $('faqd-item-categoria');
        select.textContent = '';
        categorias.forEach(function (categoria) {
            var option = document.createElement('option');
            option.value = categoria.id;
            option.textContent = categoria.name;
            select.appendChild(option);
        });
        if (selecionada && categorias.some(function (c) { return c.id === selecionada; })) select.value = selecionada;
        select.disabled = !categorias.length || bloqueado;
        $('faqd-item-titulo').disabled = !categorias.length || bloqueado;
        $('faqd-item-resumo').disabled = !categorias.length || bloqueado;
        $('faqd-item-corpo').disabled = !categorias.length || bloqueado;
        $('form-faqd-item').querySelector('[type="submit"]').disabled = !categorias.length || bloqueado;
    }

    function botaoRegistro(rotulo, acao, id, icone, estilo) {
        var botao = document.createElement('button');
        botao.type = 'button';
        botao.className = 'btn ' + estilo;
        botao.setAttribute('data-faqd-acao', acao);
        botao.setAttribute('data-faqd-id', id);
        botao.setAttribute('aria-label', rotulo);
        var i = document.createElement('i');
        i.className = icone;
        i.setAttribute('aria-hidden', 'true');
        botao.appendChild(i);
        return botao;
    }

    function registro(titulo, detalhe, id, acoes) {
        var linha = document.createElement('div');
        linha.className = 'faqd-registro';
        var textos = document.createElement('div');
        textos.className = 'faqd-registro-conteudo';
        var strong = document.createElement('strong');
        strong.textContent = titulo;
        var span = document.createElement('span');
        span.textContent = detalhe || '';
        textos.appendChild(strong);
        if (detalhe) textos.appendChild(span);
        var botoes = document.createElement('div');
        botoes.className = 'faqd-registro-acoes';
        botoes.appendChild(botaoRegistro('Editar ' + titulo, 'editar-' + acoes, id, 'ri-edit-line', 'btn-secundario'));
        botoes.appendChild(botaoRegistro('Excluir ' + titulo, 'excluir-' + acoes, id, 'ri-delete-bin-line', 'btn-perigo'));
        linha.appendChild(textos);
        linha.appendChild(botoes);
        return linha;
    }

    function listarVazio(elemento, mensagem) {
        var p = document.createElement('p');
        p.className = 'faqd-vazio';
        p.textContent = mensagem;
        elemento.appendChild(p);
    }

    function renderizar() {
        var categorias = porTipo(estadoAtual().categorias, tipo).sort(function (a, b) { return a.order - b.order; });
        var itens = estadoAtual().itens.filter(function (item) {
            return categorias.some(function (categoria) { return categoria.id === item.categoryId; });
        }).sort(function (a, b) { return a.order - b.order; });
        var listaCategorias = $('faqd-lista-categorias');
        var listaItens = $('faqd-lista-itens');
        var categoriaSelecionada = $('faqd-item-categoria').value;

        $('faqd-qtd-categorias').textContent = String(categorias.length);
        $('faqd-qtd-itens').textContent = String(itens.length);
        $('faqd-resumo-grupo').classList.toggle('hidden', tipo === 'faq');
        $('faqd-itens-titulo').textContent = tipo === 'faq' ? 'Perguntas' : 'Dicas';
        $('faqd-categorias-titulo').textContent = tipo === 'faq' ? 'Categorias de perguntas' : 'Categorias de dicas';
        $('btn-faqd-importar').classList.toggle('hidden', !!conteudo);

        listaCategorias.textContent = '';
        listaItens.textContent = '';
        opcoesDeCategoria(categorias, categoriaSelecionada);

        if (categorias.length) {
            categorias.forEach(function (categoria) {
                var quantidade = estadoAtual().itens.filter(function (item) { return item.categoryId === categoria.id; }).length;
                listaCategorias.appendChild(registro(categoria.name, quantidade + (quantidade === 1 ? ' item' : ' itens'), categoria.id, 'categoria'));
            });
        } else listarVazio(listaCategorias, 'Adicione uma categoria para começar.');

        if (itens.length) {
            itens.forEach(function (item) {
                var cat = categorias.find(function (categoria) { return categoria.id === item.categoryId; });
                var detalhe = (cat ? cat.name + ' · ' : '') + (item.summary || item.body).slice(0, 120);
                listaItens.appendChild(registro(item.title, detalhe, item.id, 'item'));
            });
        } else listarVazio(listaItens, 'Ainda não há itens nesta seção.');
    }

    function concluirSalvamento(novo, operacao) {
        if (!Schema.validar(novo)) {
            UI.toast('Os dados do conteúdo são inválidos. Confira os campos e tente novamente.', 'erro');
            return Promise.resolve(false);
        }
        return A.Servidor.salvarFaqDicas(novo).then(function () {
            conteudo = novo;
            A.Auditoria.registrar('CONTEUDO_FAQ_DICAS_ALTERADO', { tipo: tipo, operacao: operacao });
            mostrarErro('faqd-erro', '');
            UI.toast('Alterações salvas e publicadas no site.', 'sucesso');
            renderizar();
            return true;
        }).catch(function (erro) {
            mostrarErro('faqd-erro', erro.message || 'Não foi possível salvar as alterações.');
            return false;
        });
    }

    function limparFormularioCategoria() {
        $('form-faqd-categoria').reset();
        $('faqd-categoria-id').value = '';
        $('faqd-categoria-tema').value = tipo === 'faq' ? 'emergencia' : 'chaves';
        categoriaEmEdicao = '';
        $('faqd-categoria-salvar').textContent = 'Adicionar categoria';
        $('btn-faqd-categoria-cancelar').classList.add('hidden');
        mostrarErro('faqd-categoria-erro', '');
    }

    function limparFormularioItem() {
        $('form-faqd-item').reset();
        $('faqd-item-id').value = '';
        itemEmEdicao = '';
        $('faqd-item-salvar').textContent = 'Adicionar item';
        $('btn-faqd-item-cancelar').classList.add('hidden');
        mostrarErro('faqd-item-erro', '');
    }

    function editarCategoria(id) {
        var categoria = estadoAtual().categorias.find(function (item) { return item.id === id && item.kind === tipo; });
        if (!categoria) return;
        categoriaEmEdicao = id;
        $('faqd-categoria-id').value = id;
        $('faqd-categoria-nome').value = categoria.name;
        $('faqd-categoria-descricao').value = categoria.description;
        $('faqd-categoria-tema').value = categoria.theme;
        $('faqd-categoria-salvar').textContent = 'Salvar categoria';
        $('btn-faqd-categoria-cancelar').classList.remove('hidden');
        $('faqd-categoria-nome').focus();
    }

    function editarItem(id) {
        var item = estadoAtual().itens.find(function (registroItem) { return registroItem.id === id; });
        if (!item) return;
        var categoria = estadoAtual().categorias.find(function (c) { return c.id === item.categoryId; });
        if (!categoria || categoria.kind !== tipo) return;
        itemEmEdicao = id;
        opcoesDeCategoria(porTipo(estadoAtual().categorias, tipo), item.categoryId);
        $('faqd-item-id').value = id;
        $('faqd-item-categoria').value = item.categoryId;
        $('faqd-item-titulo').value = item.title;
        $('faqd-item-resumo').value = item.summary;
        $('faqd-item-corpo').value = item.body;
        $('faqd-item-salvar').textContent = 'Salvar item';
        $('btn-faqd-item-cancelar').classList.remove('hidden');
        $('faqd-item-titulo').focus();
    }

    function confirmarExclusao(acao, id) {
        var atual = estadoAtual();
        if (acao === 'categoria') {
            var categoria = atual.categorias.find(function (c) { return c.id === id && c.kind === tipo; });
            if (!categoria) return;
            var quantidade = atual.itens.filter(function (item) { return item.categoryId === id; }).length;
            var texto = quantidade
                ? 'A categoria "' + categoria.name + '" e seus ' + quantidade + (quantidade === 1 ? ' item associado serão removidos' : ' itens associados serão removidos') + '.'
                : 'A categoria "' + categoria.name + '" será removida.';
            UI.confirmar('Excluir categoria?', texto, function () {
                var novo = {
                    versao: 1,
                    categorias: atual.categorias.filter(function (c) { return c.id !== id; }),
                    itens: atual.itens.filter(function (item) { return item.categoryId !== id; })
                };
                return concluirSalvamento(novo, 'excluir_categoria');
            }, { rotulo: 'Excluir', estilo: 'perigo' });
        } else {
            var item = atual.itens.find(function (i) { return i.id === id; });
            if (!item) return;
            UI.confirmar('Excluir item?', 'O item "' + item.title + '" será removido do site.', function () {
                var novo = {
                    versao: 1,
                    categorias: atual.categorias.slice(),
                    itens: atual.itens.filter(function (i) { return i.id !== id; })
                };
                return concluirSalvamento(novo, 'excluir_item');
            }, { rotulo: 'Excluir', estilo: 'perigo' });
        }
    }

    function textoVisivel(elemento) {
        return elemento ? (elemento.innerText || elemento.textContent || '').trim() : '';
    }

    function arvoreDoHtml(elemento) {
        function percorrer(pai) {
            var nos = [];
            Array.prototype.forEach.call(pai.childNodes, function (no) {
                if (no.nodeType === Node.TEXT_NODE) {
                    if (no.nodeValue) nos.push({ text: no.nodeValue });
                    return;
                }
                if (no.nodeType !== Node.ELEMENT_NODE) return;
                var tag = no.tagName.toLowerCase();
                if (['script', 'style', 'iframe', 'object', 'embed', 'form', 'svg', 'math', 'template'].indexOf(tag) !== -1) return;
                if (TAGS_IMPORTAVEIS.indexOf(tag) === -1) {
                    nos = nos.concat(percorrer(no));
                    return;
                }
                var attrs = {};
                Array.prototype.forEach.call(no.attributes, function (atributo) {
                    var nome = atributo.name.toLowerCase();
                    var valor = atributo.value;
                    if (nome === 'class' && /^[a-zA-Z0-9 _-]{1,120}$/.test(valor)) attrs.class = valor;
                    if (nome === 'id' && /^[a-zA-Z0-9_-]{1,80}$/.test(valor)) attrs.id = valor;
                    if (nome === 'open' && tag === 'details') attrs.open = true;
                    if (nome === 'target' && tag === 'a' && valor === '_blank') attrs.target = '_blank';
                    if (nome === 'href' && tag === 'a' && valor.length <= 2048) {
                        try {
                            var url = new URL(valor, raiz.location.href);
                            if (['http:', 'https:', 'tel:', 'mailto:'].indexOf(url.protocol) !== -1) attrs.href = valor;
                        } catch (e) { /* Link inválido não é importado. */ }
                    }
                });
                nos.push({ tag: tag, attrs: attrs, children: percorrer(no) });
            });
            return nos;
        }
        return percorrer(elemento);
    }

    function extrairPagina(url, kind, destino) {
        return fetch(url, { cache: 'no-store' }).then(function (resposta) {
            if (!resposta.ok) throw new Error('Não foi possível abrir ' + url + ' para importar.');
            return resposta.text();
        }).then(function (html) {
            var pagina = new DOMParser().parseFromString(html, 'text/html');
            var chips = Array.prototype.slice.call(pagina.querySelectorAll('[data-pg-chip]'));
            var grupos = pagina.querySelectorAll('[data-pg-grupo]');
            chips.forEach(function (chip, indice) {
                var id = chip.getAttribute('data-pg-chip');
                var nome = textoVisivel(chip.querySelector('.pg-cat-nome'));
                var classeTema = Array.prototype.slice.call(chip.classList).find(function (classe) { return /^cat-[a-z0-9-]+$/.test(classe); });
                var grupo = Array.prototype.find.call(grupos, function (el) { return el.getAttribute('data-cat') === id; });
                var icone = chip.querySelector('i');
                var categoria = {
                    id: id,
                    kind: kind,
                    name: nome,
                    description: textoVisivel(grupo && grupo.querySelector('.pg-grupo-tit p')),
                    theme: classeTema ? classeTema.slice(4) : (kind === 'faq' ? 'emergencia' : 'chaves'),
                    icon: icone && /^ri-[a-z0-9-]+$/.test(icone.className) ? icone.className : ICONES[kind === 'faq' ? 'emergencia' : 'chaves'],
                    order: indice
                };
                destino.categorias.push(categoria);
            });

            Array.prototype.forEach.call(pagina.querySelectorAll('[data-pg-item]'), function (node) {
                var categoryId = node.getAttribute('data-cat');
                var cat = destino.categorias.find(function (c) { return c.id === categoryId; });
                if (!cat) return;
                var isFaq = kind === 'faq';
                var titleNode = isFaq ? node.querySelector('summary span') : node.querySelector('h3');
                var bodyNode = node.querySelector(isFaq ? '.pg-resp' : '.pg-dica-texto');
                if (!titleNode || !bodyNode) return;
                var body = textoVisivel(bodyNode);
                if (!body) return;
                var resumo = isFaq ? '' : textoVisivel(node.querySelector('.pg-resumo')).replace(/^Em resumo:\s*/i, '');
                var anchor = isFaq && /^faq-[a-zA-Z0-9_-]{1,55}$/.test(node.id) ? node.id : '';
                destino.itens.push({
                    id: Dados.novoId(),
                    categoryId: categoryId,
                    title: textoVisivel(titleNode),
                    summary: resumo,
                    body: body,
                    bodyTree: arvoreDoHtml(bodyNode),
                    anchor: anchor,
                    order: destino.itens.filter(function (item) { return item.categoryId === categoryId; }).length
                });
            });
        });
    }

    function importarAtual() {
        var novo = novoConteudo();
        $('btn-faqd-importar').disabled = true;
        mostrarErro('faqd-erro', '');
        Promise.all([
            extrairPagina('../chaveiro-maua.html', 'faq', novo),
            extrairPagina('../chaveiro-diadema.html', 'dica', novo)
        ]).then(function () {
            if (!novo.categorias.length || !novo.itens.length) throw new Error('Não foram encontrados itens para importar.');
            if (!Schema.validar(novo)) throw new Error('O conteúdo encontrado não passou na validação.');
            return concluirSalvamento(novo, 'importar_conteudo_atual');
        }).catch(function (erro) {
            mostrarErro('faqd-erro', erro.message || 'Não foi possível importar o conteúdo atual.');
        }).then(function () {
            $('btn-faqd-importar').disabled = false;
        });
    }

    function iniciar() {
        conteudo = Dados.ler(CHAVE, null);
        if (conteudo && !Schema.validar(conteudo)) {
            bloqueado = true;
            mostrarErro('faqd-erro', 'Os dados de FAQ e dicas estão inválidos. Não edite até que o conteúdo seja recuperado.');
        }
        renderizar();

        document.querySelectorAll('[data-faqd-tipo]').forEach(function (botao) {
            botao.addEventListener('click', function () {
                tipo = botao.getAttribute('data-faqd-tipo');
                document.querySelectorAll('[data-faqd-tipo]').forEach(function (outro) {
                    var ativo = outro === botao;
                    outro.classList.toggle('ativo', ativo);
                    outro.setAttribute('aria-selected', ativo ? 'true' : 'false');
                });
                limparFormularioCategoria();
                limparFormularioItem();
                renderizar();
            });
        });

        $('form-faqd-categoria').addEventListener('submit', function (evento) {
            evento.preventDefault();
            var nome = $('faqd-categoria-nome').value.trim();
            var descricao = $('faqd-categoria-descricao').value.trim();
            if (!nome) { mostrarErro('faqd-categoria-erro', 'Informe o nome da categoria.'); return; }
            if (bloqueado) return;
            var atual = estadoAtual();
            var existente = atual.categorias.find(function (c) { return c.id === categoriaEmEdicao; });
            var categoria = {
                id: existente ? existente.id : Dados.novoId(),
                kind: tipo,
                name: nome,
                description: descricao,
                theme: $('faqd-categoria-tema').value,
                icon: existente ? existente.icon : ICONES[$('faqd-categoria-tema').value],
                order: existente ? existente.order : porTipo(atual.categorias, tipo).length
            };
            var novo = {
                versao: 1,
                categorias: existente
                    ? atual.categorias.map(function (c) { return c.id === existente.id ? categoria : c; })
                    : atual.categorias.concat(categoria),
                itens: atual.itens.slice()
            };
            concluirSalvamento(novo, existente ? 'editar_categoria' : 'adicionar_categoria').then(function (salvou) {
                if (salvou) limparFormularioCategoria();
            });
        });

        $('form-faqd-item').addEventListener('submit', function (evento) {
            evento.preventDefault();
            if (bloqueado) return;
            var categoriaId = $('faqd-item-categoria').value;
            var titulo = $('faqd-item-titulo').value.trim();
            var resumo = tipo === 'faq' ? '' : $('faqd-item-resumo').value.trim();
            var corpo = $('faqd-item-corpo').value;
            if (!categoriaId || !titulo || !corpo.trim()) { mostrarErro('faqd-item-erro', 'Informe uma categoria, um título e o texto do item.'); return; }
            var atual = estadoAtual();
            var existente = atual.itens.find(function (item) { return item.id === itemEmEdicao; });
            var item = {
                id: existente ? existente.id : Dados.novoId(),
                categoryId: categoriaId,
                title: titulo,
                summary: resumo,
                body: corpo,
                bodyHtml: existente && corpo === existente.body ? existente.bodyHtml : null,
                anchor: existente ? existente.anchor : '',
                order: existente ? existente.order : atual.itens.filter(function (i) { return i.categoryId === categoriaId; }).length
            };
            var novo = {
                versao: 1,
                categorias: atual.categorias.slice(),
                itens: existente
                    ? atual.itens.map(function (i) { return i.id === existente.id ? item : i; })
                    : atual.itens.concat(item)
            };
            concluirSalvamento(novo, existente ? 'editar_item' : 'adicionar_item').then(function (salvou) {
                if (salvou) limparFormularioItem();
            });
        });

        $('faqd-lista-categorias').addEventListener('click', function (evento) {
            var botao = evento.target.closest('[data-faqd-acao]');
            if (!botao) return;
            var acao = botao.getAttribute('data-faqd-acao');
            var id = botao.getAttribute('data-faqd-id');
            if (acao === 'editar-categoria') editarCategoria(id);
            if (acao === 'excluir-categoria') confirmarExclusao('categoria', id);
        });

        $('faqd-lista-itens').addEventListener('click', function (evento) {
            var botao = evento.target.closest('[data-faqd-acao]');
            if (!botao) return;
            var acao = botao.getAttribute('data-faqd-acao');
            var id = botao.getAttribute('data-faqd-id');
            if (acao === 'editar-item') editarItem(id);
            if (acao === 'excluir-item') confirmarExclusao('item', id);
        });

        $('btn-faqd-categoria-cancelar').addEventListener('click', limparFormularioCategoria);
        $('btn-faqd-item-cancelar').addEventListener('click', limparFormularioItem);
        $('btn-faqd-importar').addEventListener('click', importarAtual);
        raiz.addEventListener('dados-restaurados', function () {
            var restaurado = Dados.ler(CHAVE, null);
            if (restaurado === null || Schema.validar(restaurado)) {
                conteudo = restaurado;
                bloqueado = false;
                mostrarErro('faqd-erro', '');
                renderizar();
            } else {
                bloqueado = true;
                mostrarErro('faqd-erro', 'Os dados restaurados de FAQ e dicas estão inválidos.');
            }
        });
    }

    A.Telas = A.Telas || {};
    A.Telas['faq-dicas'] = {
        titulo: 'FAQ e dicas',
        subtitulo: 'Categorias, perguntas e orientações públicas',
        permissao: 'conteudo.gerenciar',
        iniciar: iniciar,
        renderizar: renderizar
    };
})(window);
