/* TELA ORÇAMENTOS - clientes, assistente em etapas, catálogo e PDF */
(function () {
    'use strict';
    var raiz = document.getElementById('tela-orcamentos');
    if (!raiz) return;

    var C = 'chaveiro_clientes_v1';
    var O = 'chaveiro_orcamentos_v2';
    var F = 'chaveiro_favoritos_v1';

    function ler(chave, padrao) {
        try { return JSON.parse(localStorage.getItem(chave)) || padrao; } catch (e) { return padrao; }
    }
    function gravar(chave, valor) {
        try { localStorage.setItem(chave, JSON.stringify(valor)); return true; } catch (e) { aviso('Não foi possível salvar neste navegador.'); return false; }
    }
    var clientes, orcamentos, favoritos;
    function carregar() {
        clientes = ler(C, []);
        orcamentos = ler(O, []);
        favoritos = ler(F, { clientes: [], produtos: [] });
        if (!Array.isArray(favoritos.clientes)) favoritos.clientes = [];
        if (!Array.isArray(favoritos.produtos)) favoritos.produtos = [];
    }
    carregar();

    var etapa = 1;
    var esperandoCatalogo = false;
    var rascunho = {
        id: null,
        numero: null,
        clienteId: '',
        cliente: null,
        produtos: [],
        extras: [],
        observacoes: '',
        validade: ''
    };
    var buscaGaleria = '';
    var somenteFavoritos = false;

    function $(id) { return document.getElementById(id); }
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function novoId(prefixo) {
        return prefixo + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }
    function num(v) {
        var n = parseFloat(String(v == null ? '' : v).replace(/[^\d,-]/g, '').replace(/\.(?=\d{3}(?:\D|$))/g, '').replace(',', '.'));
        return isNa(n) ? 0 : n;
    }
    function isNa(n) { return isNaN(n); }
    function brl(n) {
        return 'R$ ' + (Number(n) || 0).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    }
    function quantidadeSegura(v) {
        var n = Number(v);
        return Number.isInteger(n) && n >= 1 && n <= 999 ? n : 1;
    }
    function valorSeguro(v) {
        var n = Number(v);
        return Number.isFinite(n) && n >= 0 && n <= 100000 ? n : 0;
    }
    function hojeIso() {
        var d = new Date();
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    function maisDias(n) {
        var d = new Date();
        d.setDate(d.getDate() + n);
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    /** Instante gravado em UTC -> data (AAAA-MM-DD) no fuso deste computador. */
    function dataLocal(instante) {
        var d = new Date(instante || '');
        if (isNaN(d.getTime())) return '';
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    function dataBR(iso) {
        return iso ? iso.split('-').reverse().join('/') : '—';
    }
    function aviso(texto) {
        var el = document.createElement('div');
        el.className = 'orc-toast';
        el.textContent = texto;
        document.body.appendChild(el);
        setTimeout(function () { el.remove(); }, 3500);
    }

    /* Navegação */
    function mostrarView(nome) {
        ['clientes', 'novo', 'salvos'].forEach(function (n) {
            $('orc-view-' + n).classList.toggle('hidden', n !== nome);
            var aba = raiz.querySelector('[data-orc-view="' + n + '"]');
            if (aba) aba.classList.toggle('ativa', n === nome);
        });
        if (nome === 'clientes') listarClientes();
        if (nome === 'novo') prepararNovo();
        if (nome === 'salvos') listarOrcamentos();
    }

    /* Clientes */
    function limparCliente() {
        $('cliente-id').value = '';
        $('cliente-nome').value = '';
        $('cliente-whatsapp').value = '';
        $('cliente-endereco').value = '';
        $('cliente-observacoes').value = '';
        $('orc-cliente-titulo').textContent = 'Novo cliente';
    }
    function salvarCliente(e) {
        if (e) e.preventDefault();
        var nome = $('cliente-nome').value.trim();
        if (!nome) { $('cliente-nome').focus(); aviso('Informe o nome do cliente.'); return; }
        var id = $('cliente-id').value;
        var cliente = {
            id: id || novoId('c'),
            nome: nome,
            telefone: $('cliente-whatsapp').value.trim(),
            endereco: $('cliente-endereco').value.trim(),
            observacoes: $('cliente-observacoes').value.trim(),
            favorito: false,
            atualizadoEm: new Date().toISOString()
        };
        if (id) {
            var antigo = clientes.find(function (c) { return c.id === id; });
            if (antigo) cliente.favorito = !!antigo.favorito;
            var indice = clientes.findIndex(function (c) { return c.id === id; });
            if (indice >= 0) clientes[indice] = cliente;
        } else clientes.push(cliente);
        gravar(C, clientes);
        $('cliente-id').value = cliente.id;
        $('orc-cliente-titulo').textContent = 'Editar cliente';
        listarClientes();
        preencherSelectClientes();
        aviso('Cliente salvo.');
    }
    function listarClientes() {
        var busca = ($('busca-clientes') ? $('busca-clientes').value : '').trim().toLowerCase();
        var lista = clientes.slice().sort(function (a, b) {
            if (!!b.favorito !== !!a.favorito) return b.favorito ? 1 : -1;
            return String(a.nome).localeCompare(String(b.nome), 'pt-BR');
        }).filter(function (c) {
            return !busca || (c.nome + ' ' + (c.telefone || '')).toLowerCase().indexOf(busca) >= 0;
        });
        var alvo = $('lista-clientes');
        if (!lista.length) { alvo.innerHTML = '<p class="orc-lista-vazia">Nenhum cliente encontrado.</p>'; return; }
        alvo.innerHTML = lista.map(function (c) {
            var qtd = orcamentos.filter(function (o) { return o.clienteId === c.id; }).length;
            return '<article class="orc-cliente-card" data-id="' + esc(c.id) + '">' +
                '<button type="button" class="orc-favorito ' + (c.favorito ? 'ativo' : '') + '" data-acao="favorito" aria-label="Favoritar cliente"><i class="ri-star-' + (c.favorito ? 'fill' : 'line') + '"></i></button>' +
                '<button type="button" class="orc-cliente-dados" data-acao="editar">' +
                '<strong>' + esc(c.nome) + '</strong><span>' + esc(c.telefone || 'Sem telefone') + '</span>' +
                '<small>' + esc(c.endereco || 'Sem endereço') + ' · ' + qtd + ' orçamento(s)</small></button>' +
                '<button type="button" class="btn btn-perigo btn-pequeno" data-acao="excluir" aria-label="Excluir cliente"><i class="ri-delete-bin-line"></i></button></article>';
        }).join('');
        alvo.querySelectorAll('.orc-cliente-card').forEach(function (card) {
            var id = card.dataset.id;
            card.querySelector('[data-acao="favorito"]').addEventListener('click', function () {
                var c = clientes.find(function (x) { return x.id === id; });
                if (c) c.favorito = !c.favorito;
                gravar(C, clientes);
                listarClientes();
            });
            card.querySelector('[data-acao="editar"]').addEventListener('click', function () {
                var c = clientes.find(function (x) { return x.id === id; });
                if (!c) return;
                $('cliente-id').value = c.id;
                $('cliente-nome').value = c.nome;
                $('cliente-whatsapp').value = c.telefone || '';
                $('cliente-endereco').value = c.endereco || '';
                $('cliente-observacoes').value = c.observacoes || '';
                $('orc-cliente-titulo').textContent = 'Editar cliente';
            });
            card.querySelector('[data-acao="excluir"]').addEventListener('click', function () {
                var c = clientes.find(function (x) { return x.id === id; });
                if (!c) return;
                if (!confirm('Excluir o cliente "' + c.nome + '"?')) return;
                clientes = clientes.filter(function (x) { return x.id !== id; });
                gravar(C, clientes);
                favoritos.clientes = favoritos.clientes.filter(function (x) { return x !== id; });
                gravar(F, favoritos);
                limparCliente();
                listarClientes();
                preencherSelectClientes();
            });
        });
    }
    function preencherSelectClientes() {
        var select = $('orc-cliente-selecionado');
        if (!select) return;
        var atual = select.value;
        var ordem = clientes.slice().sort(function (a, b) {
            if (!!b.favorito !== !!a.favorito) return b.favorito ? 1 : -1;
            return String(a.nome).localeCompare(String(b.nome), 'pt-BR');
        });
        select.innerHTML = '<option value="">Selecione um cliente</option>' + ordem.map(function (c) {
            return '<option value="' + esc(c.id) + '">' + (c.favorito ? '★ ' : '') + esc(c.nome) + (c.telefone ? ' - ' + esc(c.telefone) : '') + '</option>';
        }).join('');
        if (ordem.some(function (c) { return c.id === atual; })) select.value = atual;
    }

    /* Assistente */
    function precoCatalogo(v) {
        var n = num(v);
        return n;
    }
    function prepararNovo() {
        if (rascunho.id) return;
        if (!rascunho.cliente) {
            preencherSelectClientes();
        }
    }
    function novoOrcamento() {
        rascunho = {
            id: null,
            numero: null,
            clienteId: '',
            cliente: null,
            produtos: [],
            extras: [],
            observacoes: '',
            validade: maisDias(7)
        };
        etapa = 1;
        $('orc-cliente-selecionado').value = '';
        $('orc-cliente-novo').classList.add('hidden');
        $('orc-cliente-nome').value = '';
        $('orc-cliente-fone').value = '';
        $('orc-cliente-endereco').value = '';
        $('orc-cliente-observacoes').value = '';
        $('orc-cliente-salvar').checked = false;
        $('orc-validade').value = rascunho.validade;
        $('orc-observacoes').value = '';
        $('orc-extras').innerHTML = '';
        preencherSelectClientes();
        mostrarEtapa();
        renderizarGaleria();
        recalcular();
    }
    function mostrarEtapa() {
        for (var i = 1; i <= 4; i++) $('orc-etapa-' + i).classList.toggle('hidden', i !== etapa);
        raiz.querySelectorAll('[data-passo]').forEach(function (li) {
            var n = Number(li.dataset.passo);
            li.classList.toggle('ativo', n === etapa);
            li.classList.toggle('concluido', n < etapa);
        });
        $('btn-orc-voltar').disabled = etapa === 1;
        $('btn-orc-avancar').classList.toggle('hidden', etapa === 4);
        if (etapa === 2) renderizarGaleria();
        if (etapa === 3) renderizarExtras();
        if (etapa === 4) renderizarRevisao();
        recalcular();
    }
    function obterOuCriarClienteRapido() {
        var idSelecionado = $('orc-cliente-selecionado').value;
        var selecionado = idSelecionado && clientes.find(function (c) { return c.id === idSelecionado; });
        if (selecionado) {
            rascunho.clienteId = selecionado.id;
            rascunho.cliente = selecionado;
            return selecionado;
        }
        var nome = $('orc-cliente-nome').value.trim();
        if (!nome) { $('orc-cliente-nome').focus(); aviso('Selecione um cliente cadastrado ou informe o nome do cliente avulso.'); return null; }
        var c = {
            id: rascunho.cliente && rascunho.cliente.avulso ? rascunho.cliente.id : novoId('a'),
            nome: nome,
            telefone: $('orc-cliente-fone').value.trim(),
            endereco: $('orc-cliente-endereco').value.trim(),
            observacoes: $('orc-cliente-observacoes').value.trim(),
            avulso: true
        };
        if ($('orc-cliente-salvar').checked) {
            c.id = novoId('c');
            delete c.avulso;
            c.favorito = false;
            c.atualizadoEm = new Date().toISOString();
            clientes.push(c);
            if (!gravar(C, clientes)) { clientes.pop(); return null; }
            rascunho.clienteId = c.id;
            preencherSelectClientes();
            listarClientes();
        } else {
            rascunho.clienteId = '';
        }
        rascunho.cliente = c;
        return c;
    }

    function renderizarGaleria() {
        var alvo = $('orc-galeria');
        var catalogo = window.CatalogoAdmin;
        if (!catalogo || typeof catalogo.pronto !== 'function' || typeof catalogo.galeria !== 'function') {
            alvo.innerHTML = '<p class="orc-lista-vazia">A integração com o catálogo não foi iniciada. Recarregue o painel; se o problema continuar, verifique se o script do Catálogo está disponível.</p>';
            return;
        }
        if (!catalogo.pronto()) {
            alvo.innerHTML = '<p class="orc-lista-vazia">Carregando os produtos e serviços do catálogo...</p>';
            if (catalogo && catalogo.quandoPronto && !esperandoCatalogo) {
                esperandoCatalogo = true;
                catalogo.quandoPronto().then(function () {
                    esperandoCatalogo = false;
                    renderizarGaleria();
                }).catch(function () {
                    esperandoCatalogo = false;
                    alvo.innerHTML = '<p class="orc-lista-vazia">Não foi possível carregar o catálogo. Verifique a conexão e o arquivo do catálogo; depois, reabra Orçamentos.</p>';
                });
            }
            return;
        }
        var itens = catalogo.galeria();
        var busca = (buscaGaleria || '').trim().toLowerCase();
        var filtrados = itens.filter(function (i) {
            if (somenteFavoritos && favoritos.produtos.indexOf(i.chave) < 0) return false;
            if (!busca) return true;
            return (i.nome + ' ' + i.categoria + ' ' + i.grupo + ' ' + i.condicao).toLowerCase().indexOf(busca) >= 0;
        }).sort(function (a, b) {
            var af = favoritos.produtos.indexOf(a.chave) >= 0;
            var bf = favoritos.produtos.indexOf(b.chave) >= 0;
            if (af !== bf) return bf ? 1 : -1;
            return (a.categoria + ' ' + a.nome).localeCompare(b.categoria + ' ' + b.nome, 'pt-BR');
        });
        if (!filtrados.length) { alvo.innerHTML = '<p class="orc-lista-vazia">Nenhum item encontrado no catálogo.</p>'; return; }
        alvo.innerHTML = '<div class="orc-galeria-grade">' + filtrados.map(function (i) {
            var selecionado = rascunho.produtos.find(function (p) { return p.chave === i.chave; });
            var fav = favoritos.produtos.indexOf(i.chave) >= 0;
            var valor = valorSeguro(selecionado ? selecionado.valor : precoCatalogo(i.preco));
            var qtd = quantidadeSegura(selecionado ? selecionado.qtd : 1);
            var detalhe = [i.categoria, i.grupo || i.condicao].filter(Boolean).join(' · ');
            return '<article class="orc-produto-card ' + (selecionado ? 'selecionado' : '') + '" data-chave="' + esc(i.chave) + '">' +
                '<button type="button" class="orc-produto-favorito ' + (fav ? 'ativo' : '') + '" data-prod-fav aria-label="Favoritar produto"><i class="ri-star-' + (fav ? 'fill' : 'line') + '"></i></button>' +
                '<button type="button" class="orc-produto-selecao" data-prod-card aria-label="Selecionar ' + esc(i.nome) + '">' +
                (i.foto ? '<img src="' + esc(i.foto) + '" alt="" loading="lazy" decoding="async" />' : '<span class="orc-produto-sem-foto"><i class="ri-image-line"></i></span>') +
                '<strong>' + esc(i.nome) + '</strong><small>' + esc(detalhe) + '</small>' +
                '</button>' +
                '<div class="orc-produto-preco"><span>Preço</span><strong>' + brl(valor) + '</strong></div>' +
                (selecionado ? '<div class="orc-produto-controles"><label>Qtd.<input type="number" min="1" max="999" step="1" value="' + qtd + '" data-prod-qtd /></label><label>Valor R$<input type="text" inputmode="decimal" value="' + String(valor).replace('.', ',') + '" data-prod-valor /></label></div>' : '') +
                '</article>';
        }).join('') + '</div>';

        alvo.querySelectorAll('[data-prod-card]').forEach(function (botao) {
            botao.addEventListener('click', function () {
                var card = botao.closest('[data-chave]');
                alternarProduto(card.dataset.chave);
            });
        });
        alvo.querySelectorAll('[data-prod-fav]').forEach(function (botao) {
            botao.addEventListener('click', function () {
                var card = botao.closest('[data-chave]');
                alternarFavoritoProduto(card.dataset.chave);
            });
        });
        alvo.querySelectorAll('[data-prod-qtd]').forEach(function (input) {
            input.addEventListener('input', function () {
                var card = input.closest('[data-chave]');
                var p = rascunho.produtos.find(function (x) { return x.chave === card.dataset.chave; });
                if (p) { p.qtd = Math.min(999, Math.max(1, parseInt(input.value, 10) || 1)); recalcular(); }
            });
        });
        alvo.querySelectorAll('[data-prod-valor]').forEach(function (input) {
            input.addEventListener('input', function () {
                var card = input.closest('[data-chave]');
                var p = rascunho.produtos.find(function (x) { return x.chave === card.dataset.chave; });
                if (p) { p.valor = num(input.value); recalcular(); }
            });
        });
    }
    function alternarProduto(chave) {
        var itens = window.CatalogoAdmin.galeria();
        var indice = rascunho.produtos.findIndex(function (p) { return p.chave === chave; });
        if (indice >= 0) rascunho.produtos.splice(indice, 1);
        else {
            var i = itens.find(function (x) { return x.chave === chave; });
            if (i) rascunho.produtos.push({ chave: i.chave, descricao: i.nome, categoria: i.categoria, grupo: i.grupo, qtd: 1, valor: precoCatalogo(i.preco) });
        }
        renderizarGaleria();
        recalcular();
    }
    function alternarFavoritoProduto(chave) {
        var indice = favoritos.produtos.indexOf(chave);
        if (indice >= 0) favoritos.produtos.splice(indice, 1); else favoritos.produtos.push(chave);
        gravar(F, favoritos);
        renderizarGaleria();
    }

    window.addEventListener('catalogo-admin-pronto', function () {
        if (etapa === 2 && !$('orc-etapa-2').classList.contains('hidden')) renderizarGaleria();
    });

    function renderizarExtras() {
        var alvo = $('orc-extras');
        if (!rascunho.extras.length) { alvo.innerHTML = '<p class="orc-lista-vazia">Nenhum item extra.</p>'; return; }
        alvo.innerHTML = rascunho.extras.map(function (item, indice) {
            var qtd = item.qtd = quantidadeSegura(item.qtd);
            var valor = item.valor = valorSeguro(item.valor);
            return '<div class="orc-extra-item" data-extra="' + indice + '">' +
                '<input class="campo" data-extra-desc maxlength="160" placeholder="Descrição" value="' + esc(item.descricao) + '" />' +
                '<input class="campo" data-extra-qtd type="number" min="1" max="999" step="1" value="' + Number(qtd) + '" aria-label="Quantidade" />' +
                '<input class="campo" data-extra-valor inputmode="decimal" placeholder="0,00" value="' + String(Number(valor)).replace('.', ',') + '" aria-label="Valor" />' +
                '<strong>' + brl(Number(qtd) * Number(valor)) + '</strong>' +
                '<button type="button" class="btn btn-perigo btn-pequeno" data-extra-remover aria-label="Remover"><i class="ri-delete-bin-line"></i></button></div>';
        }).join('');
        alvo.querySelectorAll('[data-extra]').forEach(function (linha) {
            var indice = Number(linha.dataset.extra);
            linha.querySelector('[data-extra-desc]').addEventListener('input', function (e) { rascunho.extras[indice].descricao = e.target.value; });
            linha.querySelector('[data-extra-qtd]').addEventListener('input', function (e) {
                rascunho.extras[indice].qtd = Math.min(999, Math.max(1, parseInt(e.target.value, 10) || 1));
                renderizarExtras(); recalcular();
            });
            linha.querySelector('[data-extra-valor]').addEventListener('input', function (e) {
                rascunho.extras[indice].valor = num(e.target.value);
                renderizarExtras(); recalcular();
            });
            linha.querySelector('[data-extra-remover]').addEventListener('click', function () {
                rascunho.extras.splice(indice, 1); renderizarExtras(); recalcular();
            });
        });
    }
    function adicionarExtra() {
        rascunho.extras.push({ descricao: '', qtd: 1, valor: 0 });
        renderizarExtras();
    }

    function total() {
        // soma em centavos inteiros para não acumular erro de casas decimais
        var centavos = rascunho.produtos.concat(rascunho.extras).reduce(function (n, p) { return n + Math.round(p.qtd * p.valor * 100); }, 0);
        return centavos / 100;
    }
    function recalcular() {
        if ($('orc-total-parcial')) $('orc-total-parcial').textContent = brl(total());
    }

    function renderizarRevisao() {
        rascunho.observacoes = $('orc-observacoes').value.trim();
        rascunho.validade = $('orc-validade').value;
        var cliente = rascunho.cliente;
        var linhas = rascunho.produtos.map(function (p) {
            var qtd = quantidadeSegura(p.qtd), valor = valorSeguro(p.valor);
            return '<tr><td>' + esc(p.descricao) + '<small>' + esc(p.categoria) + '</small></td><td>' + Number(qtd) + '</td><td>' + brl(Number(valor)) + '</td><td>' + brl(Number(qtd) * Number(valor)) + '</td></tr>';
        }).concat(rascunho.extras.filter(function (p) { return p.descricao; }).map(function (p) {
            var qtd = quantidadeSegura(p.qtd), valor = valorSeguro(p.valor);
            return '<tr><td>' + esc(p.descricao) + '<small>Item extra</small></td><td>' + Number(qtd) + '</td><td>' + brl(Number(valor)) + '</td><td>' + brl(Number(qtd) * Number(valor)) + '</td></tr>';
        })).join('');
        $('orc-revisao').innerHTML =
            '<div class="orc-revisao-cliente"><strong>' + esc(cliente ? cliente.nome : '') + '</strong>' +
            '<span>' + esc(cliente && cliente.telefone ? cliente.telefone : 'Telefone não informado') + '</span>' +
            '<span>' + esc(cliente && cliente.endereco ? cliente.endereco : 'Endereço não informado') + '</span></div>' +
            '<table><thead><tr><th>Item</th><th>Qtd.</th><th>Unitário</th><th>Subtotal</th></tr></thead><tbody>' + (linhas || '<tr><td colspan="4">Nenhum item selecionado</td></tr>') + '</tbody></table>' +
            '<div class="orc-revisao-observacoes"><strong>Validade:</strong> ' + dataBR(rascunho.validade) +
            (rascunho.observacoes ? '<br><strong>Observações:</strong> ' + esc(rascunho.observacoes).replace(/\n/g, '<br>') : '') + '</div>' +
            '<div class="orc-revisao-total">Total: ' + brl(total()) + '</div>';
    }

    function avancar() {
        if (etapa === 1) {
            var cliente = obterOuCriarClienteRapido();
            if (!cliente) return;
            rascunho.clienteId = cliente.id;
            rascunho.cliente = cliente;
        }
        if (etapa === 3) {
            rascunho.observacoes = $('orc-observacoes').value.trim();
            rascunho.validade = $('orc-validade').value;
        }
        if (etapa < 4) { etapa++; mostrarEtapa(); }
    }
    function voltar() {
        if (etapa > 1) { etapa--; mostrarEtapa(); }
    }

    /* Salvamento, edição, duplicação, exclusão e impressão */
    function novoCodigo() {
        return Array.from(crypto.getRandomValues(new Uint8Array(16)), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    }
    /** Link público do orçamento usando apenas o código salvo no servidor. */
    function linkOrcamento(o) {
        var Q = window.Admin.QR;
        if (!window.Admin.Servidor.ativo) return null;
        if (!o.codigo) { o.codigo = novoCodigo(); gravar(O, orcamentos); }
        return Q.enderecoPublico('orcamento.html') + '?c=' + encodeURIComponent(o.codigo);
    }
    function salvarOrcamento() {
        if (!rascunho.cliente) return;
        rascunho.observacoes = $('orc-observacoes').value.trim();
        rascunho.validade = $('orc-validade').value;
        if (!rascunho.id) {
            rascunho.id = novoId('o');
            rascunho.numero = orcamentos.reduce(function (maior, o) { return Math.max(maior, Number(o.numero) || 0); }, 0) + 1;
            rascunho.criadoEm = new Date().toISOString();
        }
        rascunho.atualizadoEm = new Date().toISOString();
        rascunho.total = total();
        rascunho.codigo = rascunho.codigo || novoCodigo();
        var indice = orcamentos.findIndex(function (o) { return o.id === rascunho.id; });
        if (indice >= 0) orcamentos[indice] = JSON.parse(JSON.stringify(rascunho));
        else orcamentos.unshift(JSON.parse(JSON.stringify(rascunho)));
        gravar(O, orcamentos);
        aviso('Orçamento nº ' + rascunho.numero + ' salvo.');
        listarOrcamentos();
    }
    function abrirOrcamento(o) {
        rascunho = JSON.parse(JSON.stringify(o));
        rascunho.produtos = rascunho.produtos || [];
        rascunho.extras = rascunho.extras || [];
        rascunho.cliente = clientes.find(function (c) { return c.id === rascunho.clienteId; }) || rascunho.cliente || null;
        etapa = 1;
        preencherSelectClientes();
        $('orc-cliente-novo').classList.toggle('hidden', !(rascunho.cliente && rascunho.cliente.avulso));
        $('orc-cliente-nome').value = rascunho.cliente && rascunho.cliente.avulso ? rascunho.cliente.nome : '';
        $('orc-cliente-fone').value = rascunho.cliente && rascunho.cliente.avulso ? rascunho.cliente.telefone || '' : '';
        $('orc-cliente-endereco').value = rascunho.cliente && rascunho.cliente.avulso ? rascunho.cliente.endereco || '' : '';
        $('orc-cliente-observacoes').value = rascunho.cliente && rascunho.cliente.avulso ? rascunho.cliente.observacoes || '' : '';
        $('orc-cliente-salvar').checked = false;
        if (rascunho.clienteId) $('orc-cliente-selecionado').value = rascunho.clienteId;
        $('orc-validade').value = rascunho.validade || maisDias(7);
        $('orc-observacoes').value = rascunho.observacoes || '';
        mostrarView('novo');
        mostrarEtapa();
    }
    function duplicarOrcamento(o) {
        var copia = JSON.parse(JSON.stringify(o));
        copia.id = novoId('o');
        delete copia.codigo;
        copia.numero = orcamentos.reduce(function (maior, x) { return Math.max(maior, Number(x.numero) || 0); }, 0) + 1;
        copia.criadoEm = new Date().toISOString();
        copia.validade = maisDias(7);
        orcamentos.unshift(copia);
        gravar(O, orcamentos);
        listarOrcamentos();
        aviso('Orçamento duplicado como nº ' + copia.numero + '.');
    }
    function excluirOrcamento(o) {
        if (!confirm('Excluir o orçamento nº ' + o.numero + '?')) return;
        var indice = orcamentos.findIndex(function (x) { return x.id === o.id; });
        orcamentos.splice(indice, 1);
        gravar(O, orcamentos);
        listarOrcamentos();
        aviso('Orçamento excluído.');
    }
    function listarOrcamentos() {
        var busca = ($('busca-orcamentos') ? $('busca-orcamentos').value : '').trim().toLowerCase();
        var filtrados = orcamentos.filter(function (o) {
            var nome = o.cliente ? o.cliente.nome : '';
            var telefone = o.cliente ? o.cliente.telefone : '';
            return !busca || (nome + ' ' + telefone + ' ' + o.numero).toLowerCase().indexOf(busca) >= 0;
        }).sort(function (a, b) { return String(b.criadoEm || '').localeCompare(String(a.criadoEm || '')); });
        var alvo = $('lista-orcamentos');
        if (!filtrados.length) { alvo.innerHTML = '<p class="orc-lista-vazia">Nenhum orçamento encontrado.</p>'; return; }
        alvo.innerHTML = filtrados.map(function (o) {
            var vencido = o.validade && o.validade < hojeIso();
            return '<article class="orc-salvo-card" data-id="' + esc(o.id) + '">' +
                '<div><strong>Orçamento nº ' + esc(o.numero) + ' · ' + esc(o.cliente ? o.cliente.nome : '') + '</strong>' +
                '<span>' + dataBR(dataLocal(o.criadoEm)) + ' · válido até ' + dataBR(o.validade) +
                (vencido ? ' <b class="orc-vencido">Vencido</b>' : '') + '</span></div>' +
                '<b>' + brl(o.total) + '</b><div class="orc-salvo-acoes">' +
                '<button type="button" class="btn btn-secundario btn-pequeno" data-acao="editar">Editar</button>' +
                '<button type="button" class="btn btn-secundario btn-pequeno" data-acao="duplicar">Duplicar</button>' +
                '<button type="button" class="btn btn-secundario btn-pequeno" data-acao="imprimir">Imprimir</button>' +
                '<button type="button" class="btn btn-secundario btn-pequeno" data-acao="qr">QR Code</button>' +
                '<button type="button" class="btn btn-perigo btn-pequeno" data-acao="excluir">Excluir</button></div></article>';
        }).join('');
        alvo.querySelectorAll('.orc-salvo-card').forEach(function (card) {
            var o = orcamentos.find(function (x) { return x.id === card.dataset.id; });
            card.querySelector('[data-acao="qr"]').addEventListener('click', function () {
                var link = linkOrcamento(o);
                if (!link) { aviso('Links seguros de orçamento exigem o painel conectado ao servidor.'); return; }
                window.Admin.QR.mostrar('Orçamento nº ' + o.numero, link, 'O cliente escaneia e vê itens, preços e validade. Funciona com o site publicado.');
            });
            card.querySelector('[data-acao="editar"]').addEventListener('click', function () { abrirOrcamento(o); });
            card.querySelector('[data-acao="duplicar"]').addEventListener('click', function () { duplicarOrcamento(o); });
            card.querySelector('[data-acao="excluir"]').addEventListener('click', function () { excluirOrcamento(o); });
            card.querySelector('[data-acao="imprimir"]').addEventListener('click', function () { imprimirOrcamento(o); });
        });
    }

    function imprimirOrcamento(o) {
        var cfg = window.CatalogoAdmin && window.CatalogoAdmin.config();
        var loja = (cfg && cfg.nomeLoja) || 'Chaveiro Senador';
        var link = linkOrcamento(o);
        var imagemQR = link ? window.Admin.QR.imagem(link) : null;
        var itens = (o.produtos || []).concat((o.extras || []).filter(function (i) { return i.descricao; }).map(function (i) {
            return { descricao: i.descricao, qtd: i.qtd, valor: i.valor };
        }));
        var html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Orçamento nº ' + esc(o.numero) + '</title>' +
            '<style>body{font-family:Arial,sans-serif;margin:32px;color:#172033}h1{margin:0}header{border-bottom:3px solid #c08a28;padding-bottom:12px;margin-bottom:20px}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #ddd;padding:8px;text-align:left}td:nth-child(n+2),th:nth-child(n+2){text-align:right}.total{text-align:right;font-size:20px;margin-top:18px}.obs{margin-top:18px}@media print{button{display:none}}</style></head><body>' +
            '<header><h1>' + esc(loja) + '</h1></header><h2>Orçamento nº ' + esc(o.numero) + '</h2>' +
            '<p><strong>Cliente:</strong> ' + esc(o.cliente ? o.cliente.nome : '') + '<br><strong>Telefone:</strong> ' + esc(o.cliente && o.cliente.telefone ? o.cliente.telefone : 'Não informado') +
            '<br><strong>Validade:</strong> ' + dataBR(o.validade) + '</p><table><thead><tr><th>Item</th><th>Qtd.</th><th>Unitário</th><th>Subtotal</th></tr></thead><tbody>' +
            itens.map(function (i) {
                var qtd = quantidadeSegura(i.qtd), valor = valorSeguro(i.valor);
                return '<tr><td>' + esc(i.descricao) + '</td><td>' + Number(qtd) + '</td><td>' + brl(Number(valor)) + '</td><td>' + brl(Number(qtd) * Number(valor)) + '</td></tr>';
            }).join('') + '</tbody></table><div class="total"><strong>Total: ' + brl(o.total) + '</strong></div>' +
            (o.observacoes ? '<div class="obs"><strong>Observações:</strong><br>' + esc(o.observacoes).replace(/\n/g, '<br>') + '</div>' : '') +
            (imagemQR ? '<p style="text-align:center"><img width="150" height="150" alt="QR Code do orçamento" src="' + imagemQR + '"><br>Escaneie para ver este orçamento no celular</p>' : (!window.Admin.Servidor.ativo ? '<p>QR Code indisponível no modo local. Conecte o painel ao servidor para gerar um link seguro.</p>' : '')) +
            '<script>window.onload=function(){window.print()}<\\/script></body></html>';
        var aba = window.open('', '_blank');
        if (!aba) { aviso('Permita pop-ups para imprimir o orçamento.'); return; }
        aba.document.open();
        aba.document.write(html);
        aba.document.close();
    }

    /* Eventos */
    raiz.querySelectorAll('[data-orc-view]').forEach(function (aba) {
        aba.addEventListener('click', function () { mostrarView(aba.dataset.orcView); });
    });
    $('form-cliente').addEventListener('submit', salvarCliente);
    $('btn-cliente-novo').addEventListener('click', limparCliente);
    $('busca-clientes').addEventListener('input', listarClientes);
    $('orc-cliente-selecionado').addEventListener('change', function () {
        rascunho.clienteId = $('orc-cliente-selecionado').value;
        rascunho.cliente = clientes.find(function (c) { return c.id === rascunho.clienteId; }) || null;
    });
    $('btn-cliente-rapido').addEventListener('click', function () {
        var abriu = $('orc-cliente-novo').classList.contains('hidden');
        $('orc-cliente-novo').classList.toggle('hidden', !abriu);
        if (abriu) {
            $('orc-cliente-selecionado').value = '';
            rascunho.clienteId = '';
            rascunho.cliente = null;
            $('orc-cliente-salvar').checked = false;
            $('orc-cliente-nome').focus();
        }
    });
    $('orc-galeria-busca').addEventListener('input', function (e) { buscaGaleria = e.target.value; renderizarGaleria(); });
    $('orc-somente-favoritos').addEventListener('change', function (e) { somenteFavoritos = e.target.checked; renderizarGaleria(); });
    $('btn-orc-extra').addEventListener('click', adicionarExtra);
    $('btn-orc-voltar').addEventListener('click', voltar);
    $('btn-orc-avancar').addEventListener('click', avancar);
    $('btn-orc-salvar').addEventListener('click', salvarOrcamento);
    $('btn-orc-imprimir').addEventListener('click', function () {
        if (!rascunho.cliente) { aviso('Selecione o cliente antes de imprimir.'); return; }
        rascunho.observacoes = $('orc-observacoes').value.trim();
        rascunho.validade = $('orc-validade').value;
        rascunho.total = total();
        imprimirOrcamento(rascunho);
    });
    $('busca-orcamentos').addEventListener('input', listarOrcamentos);

    window.Admin = window.Admin || {};
    window.Admin.Telas = window.Admin.Telas || {};
    window.Admin.Telas.orcamentos = window.Admin.Telas.orcamentos || {
        titulo: 'Orçamentos',
        subtitulo: 'Criar, editar, duplicar, imprimir e excluir',
        permissao: 'orcamento.gerenciar'
    };
    window.Admin.Telas.orcamentos.renderizar = function () {
        listarClientes();
        listarOrcamentos();
        preencherSelectClientes();
    };
    window.Admin.Telas.orcamentos.iniciar = function () {};

    /* Dados alterados por outra aba ou por um backup restaurado: relê antes de gravar por cima */
    function recarregar() {
        carregar();
        window.Admin.Telas.orcamentos.renderizar();
    }
    window.addEventListener('storage', function (e) { if (!e.key || e.key === C || e.key === O || e.key === F) recarregar(); });
    window.addEventListener('dados-restaurados', recarregar);

    limparCliente();
    novoOrcamento();
    listarClientes();
    listarOrcamentos();
    preencherSelectClientes();
})();
