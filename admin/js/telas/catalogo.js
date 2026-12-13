/* =====================================================================
   TELA CATÁLOGO  (js/telas/catalogo.js)
   CRUD completo de categorias e produtos do catálogo, com troca de
   foto e preço, e geração do arquivo final (.html) do catálogo.

   Funciona sozinho: usa só os IDs do index.html e guarda os dados no
   navegador (IndexedDB). Não depende de ui.js / sessao.js.

   FLUXO
     1. "Abrir catálogo (.html)": carrega o modelo com fotos/preços (uma vez)
     2. Edite categorias e produtos (tudo salva sozinho neste navegador)
     3. "Baixar catálogo": gera o .html atualizado -> publique no site
        (esse arquivo é o LINK que você divulga)
   ===================================================================== */
(function () {
    'use strict';
    var raiz = document.getElementById('tela-catalogo');
    if (!raiz) return;

    var $ = function (id) { return document.getElementById(id); };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var slug = function (s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'item'; };
    var clone = function (o) { return JSON.parse(JSON.stringify(o)); };

    var DADOS = ['CONFIG', 'CATEGORIAS', 'IMAGENS_CUSTOM', 'IMAGENS_OCULTAS', 'TAMANHOS_CUSTOM'];
    var MAPAS = ['IMAGENS_CHAVEIRINHO', 'IMAGENS_CHAVE', 'IMAGENS_CONTROLE', 'IMAGENS_FECHADURA', 'IMAGENS_CADEADO', 'IMAGENS_MIOLO', 'IMAGENS_GAVETA', 'IMAGENS_MIOLO_GRANDE', 'IMAGENS_MIOLO_TETRA', 'IMAGENS_BATERIA', 'IMAGENS_CODIFICADAS', 'IMAGENS_ABERTURAS'];
    var CANDIDATOS = [
        '../catalogo/dist/catalogo-chaveiro-senador-corrigido.html',
        '../catalogo.html',
        '../catalogo-chaveiro-senador.html'
    ];

    var S = null;      // dados editáveis
    var TPL = null;    // texto do catálogo modelo
    var NAT = null;    // fotos originais do catálogo
    var promessaCarregamento = null;
    var erroCarregamento = null;
    var sujo = false;
    var sel = null;    // id da categoria aberta
    var busca = '';

    /* ---------- visual (injetado, para não depender do admin.css) ---------- */
    var css = document.createElement('style');
    css.textContent =
        '.cx-barra{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;padding:12px 16px;border-radius:12px;margin-bottom:16px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a}' +
        '.cx-barra.cx-sujo{background:#fffbeb;border-color:#fde68a;color:#78350f}.cx-barra.cx-erro{background:#fef2f2;border-color:#fecaca;color:#7f1d1d}' +
        '.cx-cat{display:flex;align-items:center;gap:8px;padding:9px 10px;border-radius:8px;cursor:pointer;border:1px solid transparent}.cx-cat:hover{background:#f8fafc}' +
        '.cx-cat.on{background:#fffbeb;border-color:#fcd34d}.cx-cat .i{font-size:20px;width:26px;text-align:center}.cx-cat .n{flex:1;min-width:0;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
        '.cx-cat .q{font-size:12px;color:#64748b}.cx-cat .s{display:flex;flex-direction:column}.cx-cat .s button{border:0;background:none;cursor:pointer;line-height:1;padding:1px 4px;color:#94a3b8;font-size:10px}.cx-cat .s button:disabled{opacity:.25;cursor:default}' +
        '.cx-busca{margin:0 0 12px}' +
        '.cx-prod{display:grid;grid-template-columns:104px 1fr;gap:14px;padding:12px;border:1px solid #e2e8f0;border-radius:12px;background:#fff;margin-bottom:10px}' +
        '.cx-foto{width:96px;height:96px;border-radius:10px;background:#f1f5f9;border:1px dashed #cbd5e1;display:grid;place-items:center;overflow:hidden;font-size:30px}.cx-foto img{width:100%;height:100%;object-fit:cover}' +
        '.cx-fbts{display:flex;flex-direction:column;gap:4px;margin-top:6px}.cx-fbts button{font-size:11px;padding:3px 6px}' +
        '.cx-campos{display:grid;grid-template-columns:1fr 1fr;gap:8px}.cx-campos .w{grid-column:1/3}' +
        '.cx-campos label{display:block;font-size:11px;color:#64748b;margin-bottom:2px}' +
        '.cx-acoes{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}' +
        '.cx-grupo{display:grid;grid-template-columns:104px 1fr;gap:14px;margin:18px 0 8px;padding:10px;border-left:4px solid #c08a28;background:#fef9ec;border-radius:0 10px 10px 0}' +
        '.cx-grupo .cx-campos{grid-template-columns:2fr 1fr}.cx-grupo .cx-campos .w{grid-column:1/3}' +
        '.cx-vazio{padding:34px 16px;text-align:center;color:#64748b}' +
        '.cx-toast{position:fixed;right:16px;bottom:16px;background:#0f172a;color:#fff;padding:10px 14px;border-radius:10px;display:flex;gap:12px;align-items:center;z-index:200;box-shadow:0 8px 24px rgba(0,0,0,.25)}.cx-toast button{background:none;border:0;color:#fcd34d;font-weight:700;cursor:pointer}' +
        '@media(max-width:640px){.cx-prod,.cx-grupo{grid-template-columns:1fr}.cx-fbts{flex-direction:row;flex-wrap:wrap}}';
    document.head.appendChild(css);

    function aviso(texto, desfazer) {
        var t = document.createElement('div'); t.className = 'cx-toast';
        var s = document.createElement('span'); s.textContent = texto; t.appendChild(s);
        if (desfazer) { var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Desfazer'; b.onclick = function () { desfazer(); t.remove(); }; t.appendChild(b); }
        document.body.appendChild(t); setTimeout(function () { t.remove(); }, desfazer ? 8000 : 3500);
    }

    /* ---------- armazenamento (IndexedDB) ---------- */
    var importando = false;
    var DB = {
        _p: null,
        abrir: function () { var me = this; return me._p || (me._p = new Promise(function (ok, ko) { try { var r = indexedDB.open('chaveiro-catalogo', 1); r.onupgradeneeded = function () { r.result.createObjectStore('kv'); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { ko(r.error); }; } catch (e) { ko(e); } })); },
        ler: function (k) { return this.abrir().then(function (d) { return new Promise(function (ok, ko) { var q = d.transaction('kv').objectStore('kv').get(k); q.onsuccess = function () { ok(q.result); }; q.onerror = function () { ko(q.error); }; }); }).catch(function () { return undefined; }); },
        gravar: function (k, v) { return this.abrir().then(function (d) { return new Promise(function (ok, ko) { var t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = function () { if (!importando) window.dispatchEvent(new Event('catalogo-gravado')); ok(); }; t.onerror = function () { ko(t.error); }; }); }).catch(function () { }); }
    };
    var tmr = null;
    function salvar(marcar) {
        if (marcar !== false) sujo = true;
        mostrarBarra();
        clearTimeout(tmr); tmr = setTimeout(function () { DB.gravar('dados', { S: S, sujo: sujo }); }, 300);
    }
    window.addEventListener('beforeunload', function (e) { if (sujo) { e.preventDefault(); e.returnValue = ''; } });

    /* usado pelo backup em Configurações */
    window.CatalogoBackup = {
        exportar: function () {
            return Promise.all([DB.ler('dados'), DB.ler('modelo')]).then(function (r) { return { dados: r[0] || null, modelo: r[1] || null }; });
        },
        importar: function (c, silencioso) {
            clearTimeout(tmr); sujo = false; importando = !!silencioso;
            return Promise.all([c.dados && DB.gravar('dados', c.dados), c.modelo && DB.gravar('modelo', c.modelo)])
                .then(function () { importando = false; });
        }
    };

    /* ---------- arquivo do catálogo ---------- */
    function achar(t, n) {
        var k = 'const ' + n + ' = ', i = t.indexOf(k); if (i < 0) return null;
        var s = i + k.length, o = t[s], c = o === '{' ? '}' : ']', d = 0, j = s;
        for (; j < t.length; j++) {
            var ch = t[j];
            if (ch === '"') { j++; while (t[j] !== '"') { if (t[j] === '\\') j++; j++; } }
            else if (ch === o) d++; else if (ch === c && --d === 0) break;
        }
        return [s, j + 1];
    }
    function lerCatalogo(txt) {
        var d = {}, N = {}, b;
        DADOS.forEach(function (n) { b = achar(txt, n); if (!b) throw Error('não encontrei ' + n); d[n] = JSON.parse(txt.slice(b[0], b[1])); });
        MAPAS.forEach(function (n) { b = achar(txt, n); N[n] = b ? JSON.parse(txt.slice(b[0], b[1])) : {}; });
        return { d: d, N: N };
    }
    function gerarHtml() {
        var t = TPL;
        DADOS.forEach(function (n) { var b = achar(t, n); t = t.slice(0, b[0]) + JSON.stringify(S[n], null, 2) + t.slice(b[1]); });
        return t;
    }
    function aplicarModelo(txt) {
        var r = lerCatalogo(txt);
        S = r.d; NAT = r.N; TPL = txt; sel = S.CATEGORIAS[0] && S.CATEGORIAS[0].id; sujo = false; busca = '';
        DB.gravar('modelo', { TPL: TPL, NAT: NAT }); salvar(false); tudo();
        window.dispatchEvent(new Event('catalogo-admin-pronto'));
    }

    /* ---------- preço ---------- */
    function fmtPreco(v) {
        var s = String(v == null ? '' : v).trim(); if (!s) return 'R$ 0,00';
        if (/^\d+([.,]\d{1,2})?$/.test(s)) return 'R$ ' + parseFloat(s.replace(',', '.')).toFixed(2).replace('.', ',');
        return s;
    }

    /* ---------- fotos (mesma regra do editor original) ---------- */
    function natFoto(c, p) {
        if (!NAT) return null;
        if (p.tipo && c.id === 'copia-chaves') return (NAT.IMAGENS_CHAVE || {})[p.tipo] || (NAT.IMAGENS_CHAVE || {}).yale || null;
        var m = { chaveirinho: ['IMAGENS_CHAVEIRINHO'], 'controle-portao': ['IMAGENS_CONTROLE'], bateria: ['IMAGENS_BATERIA'], cadeados: ['IMAGENS_CADEADO'], miolos: ['IMAGENS_MIOLO', 'IMAGENS_GAVETA', 'IMAGENS_MIOLO_GRANDE', 'IMAGENS_MIOLO_TETRA'], aberturas: ['IMAGENS_ABERTURAS'], 'chaves-codificadas': ['IMAGENS_CODIFICADAS'] }[c.id] || [];
        for (var i = 0; i < m.length; i++) if (p.foto && NAT[m[i]] && NAT[m[i]][p.foto]) return NAT[m[i]][p.foto];
        return null;
    }
    function fotoGrupo(g) { return S.IMAGENS_OCULTAS['group:' + g] ? null : (S.IMAGENS_CUSTOM[g] || (NAT && (NAT.IMAGENS_FECHADURA || {})[g]) || null); }
    function fotoDe(c, p) {
        if (p.semFoto) return null;
        var U = S.IMAGENS_CUSTOM, O = S.IMAGENS_OCULTAS;
        if (c.id === 'fechaduras') {
            if (p.fotoModo === 'individual' && p.foto && !O[p.foto] && U[p.foto]) return U[p.foto];
            return p.grupo ? fotoGrupo(p.grupo) : null;
        }
        if (p.fotoModo === 'grupo' && p.grupo && !O['group:' + p.grupo] && U[p.grupo]) return U[p.grupo];
        if (p.foto && !O[p.foto] && U[p.foto]) return U[p.foto];
        return natFoto(c, p);
    }
    var chaveFoto = function (c, p) { return p.foto || slug(c.id + '_' + p.nome); };
    var ehNativa = function (k) { return !!NAT && MAPAS.some(function (m) { return NAT[m] && NAT[m][k]; }); };
    function chaveUnica(base, self) {
        var k = base, n = 2;
        var usada = function (x) { return S.IMAGENS_CUSTOM[x] || S.CATEGORIAS.some(function (c) { return c.produtos.some(function (q) { return q !== self && chaveFoto(c, q) === x; }); }); };
        while (usada(k)) k = base + '_' + n++;
        return k;
    }
    function reduzir(file) {
        return new Promise(function (r) {
            var u = URL.createObjectURL(file), i = new Image();
            i.onload = function () { var k = Math.min(1, 900 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); r(c.toDataURL('image/jpeg', .82)); };
            i.onerror = function () { URL.revokeObjectURL(u); r(null); }; i.src = u;
        });
    }
    function escolherFoto(cb) {
        var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
        i.onchange = function () { if (!i.files[0]) return; reduzir(i.files[0]).then(function (d) { if (!d) { aviso('Não consegui ler essa imagem.'); return; } cb(d); salvar(); render(); }); };
        i.click();
    }

    /* ---------- categoria / produtos: ações ---------- */
    var catAtual = function () { return S && S.CATEGORIAS.filter(function (c) { return c.id === sel; })[0] || null; };

    function novaCategoria() {
        if (!S) return semDados();
        var n = (prompt('Nome da nova categoria:') || '').trim(); if (!n) return;
        var id = slug(n); while (S.CATEGORIAS.some(function (c) { return c.id === id; })) id += '_2';
        S.CATEGORIAS.push({ id: id, nome: n, icone: '📦', descricao: '', produtos: [] }); sel = id; busca = ''; salvar(); tudo(); aviso('Categoria criada.');
    }
    function excluirCategoria() {
        var c = catAtual(); if (!c) return;
        if (S.CATEGORIAS.length < 2) { aviso('O catálogo precisa ter pelo menos uma categoria.'); return; }
        if (!confirm('Excluir a categoria "' + c.nome + '" e os ' + c.produtos.length + ' itens dela?')) return;
        var i = S.CATEGORIAS.indexOf(c); S.CATEGORIAS.splice(i, 1); sel = S.CATEGORIAS[Math.min(i, S.CATEGORIAS.length - 1)].id; salvar(); tudo();
        aviso('Categoria excluída.', function () { S.CATEGORIAS.splice(i, 0, c); sel = c.id; salvar(); tudo(); });
    }
    function moverCategoria(i, d) {
        var a = S.CATEGORIAS, j = i + d; if (j < 0 || j >= a.length) return;
        var t = a[i]; a[i] = a[j]; a[j] = t; salvar(); tudo();
    }
    function novoProduto(apos) {
        var c = catAtual(); if (!c) return;
        var a = c.produtos, b = apos >= 0 ? a[apos] : a[a.length - 1], n = { nome: 'Novo item', desc: '', preco: 'R$ 0,00' };
        if (b && b.grupo) n.grupo = b.grupo; if (c.id === 'fechaduras') delete n.desc;
        a.splice(apos >= 0 ? apos + 1 : a.length, 0, n); busca = ''; salvar(); render();
        var campos = $('catalogo-lista-produtos').querySelectorAll('.cx-prod'); var el = campos[apos >= 0 ? apos + 1 : campos.length - 1];
        if (el) { el.scrollIntoView({ block: 'center' }); var inp = el.querySelector('[data-f="nome"]'); if (inp) { inp.focus(); inp.select(); } }
    }
    function duplicarProduto(i) {
        var c = catAtual(), n = clone(c.produtos[i]), U = S.IMAGENS_CUSTOM, O = S.IMAGENS_OCULTAS;
        if (n.foto && n.fotoModo !== 'grupo' && U[n.foto]) { var o = n.foto, k = chaveUnica(slug(c.id + '_' + n.nome)); U[k] = U[o]; if (O[o]) O[k] = true; if (ehNativa(o) && !n.fotoNat) n.fotoNat = o; n.foto = k; }
        c.produtos.splice(i + 1, 0, n); salvar(); render(); aviso('Produto duplicado.');
    }
    function excluirProduto(i) {
        var c = catAtual(), p = c.produtos[i];
        if (!confirm('Excluir "' + p.nome + '"?')) return;
        c.produtos.splice(i, 1); salvar(); render();
        aviso('Produto excluído.', function () { c.produtos.splice(i, 0, p); salvar(); render(); });
    }
    function moverProduto(i, d) {
        var a = catAtual().produtos, j = i + d; if (j < 0 || j >= a.length) return;
        var t = a[i]; a[i] = a[j]; a[j] = t; salvar(); render();
    }
    function fotoProduto(i, op) {
        var c = catAtual(), p = c.produtos[i], U = S.IMAGENS_CUSTOM, O = S.IMAGENS_OCULTAS, k = chaveFoto(c, p);
        if (op === 'set') {
            return escolherFoto(function (d) {
                var k0 = chaveFoto(c, p), nk = k0;
                var dividida = S.CATEGORIAS.some(function (cc) { return cc.produtos.some(function (q) { return q !== p && (chaveFoto(cc, q) === k0 || q.fotoNat === k0); }); });
                if (dividida) { if (p.foto && ehNativa(p.foto) && !p.fotoNat) p.fotoNat = p.foto; nk = chaveUnica(slug(c.id + '_' + p.nome), p); }
                p.foto = nk; p.fotoModo = 'individual'; delete p.semFoto; U[nk] = d; delete O[nk];
            });
        }
        if (op === 'off') p.semFoto = true;
        if (op === 'orig') { delete p.semFoto; delete U[k]; delete O[k]; if (p.fotoModo === 'individual') delete p.fotoModo; if (p.fotoNat) { p.foto = p.fotoNat; delete p.fotoNat; } }
        salvar(); render();
    }
    function fotoDoGrupo(g, op) {
        var U = S.IMAGENS_CUSTOM, O = S.IMAGENS_OCULTAS;
        if (op === 'set') return escolherFoto(function (d) { U[g] = d; delete O['group:' + g]; });
        if (op === 'off') O['group:' + g] = true;
        if (op === 'orig') { delete U[g]; delete O['group:' + g]; }
        salvar(); render();
    }
    function tamanhoGrupo(g, v) { var n = Math.round(+v); if (v && n > 0) S.TAMANHOS_CUSTOM[g] = Math.min(250, Math.max(60, n)); else delete S.TAMANHOS_CUSTOM[g]; salvar(); }
    function renomearGrupo(a, n, v) {
        var ps = catAtual().produtos, velho = ps[a].grupo; v = (v || '').trim(); if (!v || v === velho) return render();
        var U = S.IMAGENS_CUSTOM, O = S.IMAGENS_OCULTAS, T = S.TAMANHOS_CUSTOM;
        for (var i = a; i < a + n; i++) ps[i].grupo = v;
        if (U[velho]) { U[v] = U[velho]; delete U[velho]; }
        if (O['group:' + velho]) { O['group:' + v] = true; delete O['group:' + velho]; }
        if (T[velho]) { T[v] = T[velho]; delete T[velho]; }
        if (catAtual().id === 'fechaduras' && NAT && (NAT.IMAGENS_FECHADURA || {})[velho] && !U[v] && !(NAT.IMAGENS_FECHADURA || {})[v]) U[v] = NAT.IMAGENS_FECHADURA[velho];
        salvar(); render();
    }

    /* ---------- desenho da tela ---------- */
    function semDados() { aviso('Primeiro abra o catálogo (.html) para carregar os produtos.'); $('cx-arquivo').click(); }

    function mostrarBarra() {
        var b = $('cx-barra'); if (!b) return;
        if (!S) { b.className = 'cx-barra'; b.innerHTML = '<span>📂 <b>Abra o catálogo (.html)</b> para carregar produtos, fotos e preços e começar a editar.</span><button type="button" class="btn btn-primario" data-cx="abrir">Abrir catálogo (.html)</button>'; return; }
        if (sujo) { b.className = 'cx-barra cx-sujo'; b.innerHTML = '<span>● <b>Alterações ainda não publicadas.</b> Baixe o catálogo e envie o arquivo para o site para valer no link.</span><button type="button" class="btn btn-primario" data-cx="baixar">Baixar catálogo</button>'; }
        else { b.className = 'cx-barra'; b.innerHTML = '<span>✔ Tudo salvo neste navegador. O link do catálogo muda quando você publicar o arquivo baixado.</span>'; }
    }

    function desenharCategorias() {
        $('catalogo-qtd-categorias').textContent = S.CATEGORIAS.length;
        $('catalogo-lista-categorias').innerHTML = S.CATEGORIAS.map(function (c, i) {
            return '<div class="cx-cat' + (c.id === sel ? ' on' : '') + '" data-cat="' + esc(c.id) + '"><span class="i">' + esc(c.icone) + '</span><span class="n">' + esc(c.nome) + '</span><span class="q">' + c.produtos.length + '</span><span class="s"><button type="button" data-cmv="-1" aria-label="Subir"' + (i === 0 ? ' disabled' : '') + '>▲</button><button type="button" data-cmv="1" aria-label="Descer"' + (i === S.CATEGORIAS.length - 1 ? ' disabled' : '') + '>▼</button></span></div>';
        }).join('');
    }

    function render() {
        var vazio = $('catalogo-vazio'), conteudo = $('catalogo-editor-conteudo');
        if (!S) { $('catalogo-qtd-categorias').textContent = '0'; $('catalogo-lista-categorias').innerHTML = ''; vazio.classList.remove('hidden'); conteudo.classList.add('hidden'); vazio.querySelector('strong').textContent = 'Catálogo não carregado'; vazio.querySelector('span').textContent = 'Use "Abrir catálogo (.html)" para começar.'; return; }
        desenharCategorias();
        var c = catAtual();
        if (!c) { vazio.classList.remove('hidden'); conteudo.classList.add('hidden'); vazio.querySelector('strong').textContent = 'Nenhuma categoria selecionada'; vazio.querySelector('span').textContent = 'Selecione uma categoria ou crie uma nova.'; return; }
        vazio.classList.add('hidden'); conteudo.classList.remove('hidden');
        var ae = document.activeElement;
        if (ae !== $('catalogo-categoria-nome')) $('catalogo-categoria-nome').value = c.nome;
        if (ae !== $('catalogo-categoria-icone')) $('catalogo-categoria-icone').value = c.icone;
        if (ae !== $('catalogo-categoria-descricao')) $('catalogo-categoria-descricao').value = c.descricao || '';
        desenharProdutos(c);
    }

    function desenharProdutos(c) {
        var q = busca.trim().toLowerCase(), filtrando = !!q, lk = c.id === 'fechaduras', h = '', prev = null, ps = c.produtos;
        var lista = $('catalogo-lista-produtos');
        // campo de busca (criado uma vez, antes da lista)
        var bx = $('cx-busca');
        if (!bx) { bx = document.createElement('input'); bx.id = 'cx-busca'; bx.type = 'search'; bx.className = 'campo cx-busca'; bx.placeholder = 'Buscar produto neste catálogo…'; bx.setAttribute('aria-label', 'Buscar produto'); lista.parentNode.insertBefore(bx, lista); }
        if (bx !== document.activeElement) bx.value = busca;
        ps.forEach(function (p, i) {
            var texto = (p.nome + ' ' + (p.desc || '') + ' ' + (p.grupo || '') + ' ' + (p.condicao || '')).toLowerCase();
            if (filtrando && texto.indexOf(q) < 0) { prev = p.grupo; return; }
            if (lk && !filtrando && (i === 0 || p.grupo !== prev)) {
                var n = 0; while (ps[i + n] && ps[i + n].grupo === p.grupo) n++;
                var g = p.grupo || '', fg = fotoGrupo(g), larguraGrupo = Number(S.TAMANHOS_CUSTOM[g]);
                if (!Number.isFinite(larguraGrupo) || larguraGrupo < 60 || larguraGrupo > 250) larguraGrupo = '';
                h += '<div class="cx-grupo" data-gi="' + i + '" data-gn="' + n + '" data-g="' + esc(g) + '"><div><div class="cx-foto">' + (fg ? '<img alt="" src="' + esc(fg) + '">' : esc(c.icone)) + '</div></div>' +
                    '<div><div class="cx-campos"><div class="w"><label>Modelo (nome do grupo — renomeia todos os itens dele)</label><input class="campo" data-gf="nome" value="' + esc(g) + '"></div>' +
                    '<div><label>Largura da foto (60–250 px; vazio = padrão)</label><input class="campo" type="number" min="60" max="250" data-gf="tam" value="' + larguraGrupo + '"></div></div>' +
                    '<div class="cx-acoes"><button type="button" class="btn btn-secundario btn-pequeno" data-gb="set">Trocar foto do grupo</button><button type="button" class="btn btn-secundario btn-pequeno" data-gb="off">Remover foto</button><button type="button" class="btn btn-secundario btn-pequeno" data-gb="orig">Restaurar original</button><button type="button" class="btn btn-secundario btn-pequeno" data-gb="add">+ item no grupo</button></div></div></div>';
            }
            prev = p.grupo;
            var f = fotoDe(c, p);
            h += '<div class="cx-prod" data-i="' + i + '"><div><div class="cx-foto">' + (f ? '<img loading="lazy" alt="" src="' + esc(f) + '">' : esc(c.icone)) + '</div>' +
                '<div class="cx-fbts"><button type="button" class="btn btn-secundario btn-pequeno" data-pb="set">Trocar foto</button><button type="button" class="btn btn-secundario btn-pequeno" data-pb="off">Sem foto</button><button type="button" class="btn btn-secundario btn-pequeno" data-pb="orig">Original</button></div></div>' +
                '<div><div class="cx-campos"><div class="w"><label>Nome</label><input class="campo" data-f="nome" maxlength="100" value="' + esc(p.nome) + '"></div>' +
                (lk ? '' : '<div class="w"><label>Descrição</label><textarea class="campo" rows="2" data-f="desc" maxlength="300">' + esc(p.desc) + '</textarea></div>') +
                '<div><label>Preço</label><input class="campo" data-f="preco" value="' + esc(p.preco) + '"></div>' +
                '<div><label>Condição (ex.: Balcão)</label><input class="campo" data-f="condicao" maxlength="40" value="' + esc(p.condicao) + '"></div>' +
                '<div class="w"><label>Grupo / bloco (itens seguidos com o mesmo grupo ficam juntos)</label><input class="campo" data-f="grupo" maxlength="80" value="' + esc(p.grupo) + '"></div></div>' +
                '<div class="cx-acoes"><button type="button" class="btn btn-secundario btn-pequeno" data-pb="up"' + (filtrando || i === 0 ? ' disabled' : '') + '>↑</button><button type="button" class="btn btn-secundario btn-pequeno" data-pb="down"' + (filtrando || i === ps.length - 1 ? ' disabled' : '') + '>↓</button>' +
                '<button type="button" class="btn btn-secundario btn-pequeno" data-pb="dup">Duplicar</button><button type="button" class="btn btn-secundario btn-pequeno" data-pb="add">+ abaixo</button><button type="button" class="btn btn-perigo btn-pequeno" data-pb="del">Excluir</button></div></div></div>';
        });
        if (!h) h = '<div class="cx-vazio">' + (filtrando ? '🔍 Nenhum produto encontrado.' : '📦 Esta categoria ainda não tem produtos. Clique em “Novo produto”.') + '</div>';
        lista.innerHTML = h;
    }

    function tudo() { mostrarBarra(); render(); }

    /* ---------- eventos ---------- */
    $('catalogo-lista-categorias').addEventListener('click', function (e) {
        var m = e.target.closest('[data-cmv]');
        if (m) { e.stopPropagation(); moverCategoria(S.CATEGORIAS.indexOf(catAtualPorEl(m)), +m.dataset.cmv); return; }
        var c = e.target.closest('.cx-cat'); if (c) { sel = c.dataset.cat; busca = ''; render(); }
    });
    function catAtualPorEl(el) { var id = el.closest('.cx-cat').dataset.cat; return S.CATEGORIAS.filter(function (c) { return c.id === id; })[0]; }

    function campoCategoria(k, v) { var c = catAtual(); if (!c) return; c[k] = v; salvar(); if (k !== 'descricao') desenharCategorias(); }
    $('catalogo-categoria-nome').addEventListener('input', function (e) { if (e.target.value.trim()) campoCategoria('nome', e.target.value); });
    $('catalogo-categoria-icone').addEventListener('input', function (e) { campoCategoria('icone', e.target.value || '📦'); });
    $('catalogo-categoria-descricao').addEventListener('input', function (e) { campoCategoria('descricao', e.target.value); });
    $('btn-catalogo-excluir-categoria').addEventListener('click', excluirCategoria);
    $('btn-catalogo-nova-categoria').addEventListener('click', novaCategoria);
    $('btn-catalogo-novo-produto').addEventListener('click', function () { novoProduto(-1); });

    var listaProd = $('catalogo-lista-produtos');
    listaProd.parentNode.addEventListener('input', function (e) {
        var t = e.target;
        if (t.id === 'cx-busca') { busca = t.value; var c = catAtual(); desenharProdutos(c); var b = $('cx-busca'); b.focus(); b.setSelectionRange(busca.length, busca.length); return; }
        var card = t.closest('.cx-prod');
        if (card && t.dataset.f) {
            var p = catAtual().produtos[+card.dataset.i], k = t.dataset.f, v = t.value;
            if (v === '' && k !== 'nome' && k !== 'preco') delete p[k]; else p[k] = v; salvar();
        }
    });
    listaProd.parentNode.addEventListener('change', function (e) {
        var t = e.target, card = t.closest('.cx-prod');
        if (card && t.dataset.f === 'preco') { var p = catAtual().produtos[+card.dataset.i]; p.preco = fmtPreco(t.value); t.value = p.preco; salvar(); }
        if (card && t.dataset.f === 'grupo') { render(); }
        if (card && t.dataset.f === 'nome' && !t.value.trim()) { var q = catAtual().produtos[+card.dataset.i]; q.nome = 'Sem nome'; t.value = q.nome; salvar(); }
        var g = t.closest('.cx-grupo');
        if (g && t.dataset.gf === 'nome') renomearGrupo(+g.dataset.gi, +g.dataset.gn, t.value);
        if (g && t.dataset.gf === 'tam') { tamanhoGrupo(g.dataset.g, t.value); }
    });
    listaProd.parentNode.addEventListener('click', function (e) {
        var b = e.target.closest('[data-pb]'), gb = e.target.closest('[data-gb]');
        if (b) {
            var i = +b.closest('.cx-prod').dataset.i, a = b.dataset.pb;
            if (a === 'up') moverProduto(i, -1); else if (a === 'down') moverProduto(i, 1); else if (a === 'dup') duplicarProduto(i);
            else if (a === 'add') novoProduto(i); else if (a === 'del') excluirProduto(i); else fotoProduto(i, a);
        } else if (gb) {
            var g = gb.closest('.cx-grupo'), op = gb.dataset.gb;
            if (op === 'add') novoProduto(+g.dataset.gi + (+g.dataset.gn) - 1); else fotoDoGrupo(g.dataset.g, op);
        }
    });

    /* ---------- barra superior: abrir / baixar / prévia ---------- */
    var acoes = raiz.querySelector('.catalogo-admin-acoes');
    var arq = document.createElement('input'); arq.type = 'file'; arq.accept = '.html,text/html'; arq.id = 'cx-arquivo'; arq.hidden = true; acoes.appendChild(arq);
    var bAbrir = document.createElement('button'); bAbrir.type = 'button'; bAbrir.className = 'btn btn-secundario'; bAbrir.innerHTML = '<i class="ri-folder-open-line"></i> Abrir catálogo (.html)'; bAbrir.dataset.cx = 'abrir'; acoes.insertBefore(bAbrir, $('btn-catalogo-preview'));
    var barra = document.createElement('div'); barra.id = 'cx-barra'; barra.className = 'cx-barra'; var cab = raiz.querySelector('.catalogo-admin-cabecalho'); cab.parentNode.insertBefore(barra, cab.nextSibling);

    raiz.addEventListener('click', function (e) {
        var x = e.target.closest('[data-cx]'); if (!x) return;
        if (x.dataset.cx === 'abrir') arq.click(); else if (x.dataset.cx === 'baixar') baixar();
    });
    arq.addEventListener('change', function () {
        var f = arq.files[0]; arq.value = ''; if (!f) return;
        if (sujo && !confirm('Você tem alterações não baixadas. Abrir outro arquivo substitui tudo. Continuar?')) return;
        f.text().then(function (t) { try { aplicarModelo(t); aviso('Catálogo aberto: ' + S.CATEGORIAS.length + ' categorias, ' + S.CATEGORIAS.reduce(function (a, c) { return a + c.produtos.length; }, 0) + ' itens.'); } catch (x) { aviso('Este arquivo não parece o catálogo do Chaveiro Senador (' + x.message + ').'); } });
    });
    function baixar() {
        if (!S || !TPL) return semDados();
        var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([gerarHtml()], { type: 'text/html' })); a.download = 'catalogo-chaveiro-senador.html';
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
        sujo = false; salvar(false); aviso('Catálogo baixado. Envie este arquivo ao site para atualizar o link.');
    }
    $('btn-catalogo-baixar').addEventListener('click', baixar);
    var btnQr = document.createElement('button');
    btnQr.type = 'button'; btnQr.id = 'btn-catalogo-qr'; btnQr.className = 'btn btn-secundario'; btnQr.textContent = 'QR Code';
    btnQr.addEventListener('click', function () {
        var servidor = window.Admin.Servidor.ativo;
        window.Admin.QR.mostrar('Catálogo', window.Admin.QR.enderecoPublico('catalogo.php'),
            servidor ? 'As alterações aparecem sozinhas para quem abrir este QR.' : 'Funciona depois que o site for publicado. Para atualizar: Baixar catálogo e enviar à hospedagem.');
    });
    $('btn-catalogo-baixar').after(btnQr);

    function urlPublicada() { try { return localStorage.getItem('catalogo_url') || CANDIDATOS[0]; } catch (e) { return CANDIDATOS[0]; } }
    function abrirPrevia() {
        var p = $('catalogo-painel-preview');
        if (p.classList.contains('hidden')) {
            var u = urlPublicada();
            $('catalogo-painel-editor').classList.add('hidden');
            $('catalogo-preview').src = u;
            p.classList.remove('hidden');
            var f = p.querySelector('.cx-url'); if (!f) { f = document.createElement('p'); f.className = 'cx-url'; f.style.cssText = 'font-size:12px;color:#64748b;margin:6px 0'; p.insertBefore(f, $('catalogo-preview')); }
            f.innerHTML = 'Mostrando o catálogo <b>publicado</b> em <code>' + esc(u) + '</code>. <button type="button" class="btn btn-secundario btn-pequeno" data-cx="url">Alterar endereço</button>';
        } else {
            p.classList.add('hidden');
            $('catalogo-painel-editor').classList.remove('hidden');
        }
    }
    $('btn-catalogo-preview').addEventListener('click', abrirPrevia);
    $('btn-catalogo-recarregar').addEventListener('click', function () { $('catalogo-preview').src = urlPublicada(); });
    $('catalogo-painel-preview').addEventListener('click', function (e) {
        if (!e.target.closest('[data-cx="url"]')) return;
        var v = prompt('Endereço do catálogo publicado (ex.: ../catalogo-chaveiro-senador.html ou https://seusite.com.br/catalogo.html):', urlPublicada());
        if (v) { try { localStorage.setItem('catalogo_url', v.trim()); } catch (x) { } $('catalogo-painel-preview').classList.add('hidden'); abrirPrevia(); }
    });

    /* ---------- interface para outras telas (orçamentos) ---------- */
    window.CatalogoAdmin = {
        html: function () { return S && TPL ? gerarHtml() : null; },
        itens: function () { var r = []; if (S) S.CATEGORIAS.forEach(function (c) { c.produtos.forEach(function (p) { r.push({ categoria: c.nome, nome: p.nome, grupo: p.grupo || '', preco: p.preco, condicao: p.condicao || '' }); }); }); return r; },
        galeria: function () {
            var r = [];
            if (!S) return r;
            S.CATEGORIAS.forEach(function (c) {
                c.produtos.forEach(function (p) {
                    r.push({
                        chave: c.id + '|' + (p.nome || ''),
                        categoria: c.nome,
                        nome: p.nome || 'Sem nome',
                        grupo: p.grupo || '',
                        preco: p.preco || '',
                        condicao: p.condicao || '',
                        foto: fotoDe(c, p)
                    });
                });
            });
            return r;
        },
        config: function () { return S ? S.CONFIG : null; },
        pronto: function () { return !!S; },
        quandoPronto: function () {
            if (S) return Promise.resolve();
            if (!promessaCarregamento) return Promise.reject(new Error('O carregamento do catálogo ainda não foi iniciado.'));
            return promessaCarregamento.then(function () {
                if (!S) throw erroCarregamento || new Error('O catálogo não contém produtos carregados.');
            });
        }
    };

    function carregarCopia() {
        return new Promise(function (ok, ko) {
            var s = document.createElement('script');
            s.src = '../catalogo/dist/catalogo-modelo.js';
            s.onload = function () { window.CATALOGO_MODELO ? ok(window.CATALOGO_MODELO) : ko(); };
            s.onerror = ko;
            document.head.appendChild(s);
        });
    }

    /* ---------- início ---------- */
    function iniciar() {
        promessaCarregamento = Promise.all([DB.ler('dados'), DB.ler('modelo')]).then(function (r) {
            var salvo = r[0], modelo = r[1];
            if (modelo && modelo.TPL) { TPL = modelo.TPL; NAT = modelo.NAT; }
            if (salvo && salvo.S && salvo.S.CATEGORIAS && salvo.S.CATEGORIAS.length) {
                S = salvo.S; sujo = !!salvo.sujo; sel = S.CATEGORIAS[0].id; tudo();
                window.dispatchEvent(new Event('catalogo-admin-pronto'));
                return;
            }
            tudo();
            function tentar(i) {
                if (i >= CANDIDATOS.length) return Promise.reject(new Error('Não foi possível carregar o catálogo do site.'));
                return fetch(CANDIDATOS[i], { cache: 'no-store' }).then(function (rs) {
                    if (!rs.ok) throw new Error('Catálogo indisponível: ' + CANDIDATOS[i]);
                    return rs.text();
                }).then(function (t) {
                    aplicarModelo(t);
                    aviso('Catálogo carregado de ' + CANDIDATOS[i]);
                }).catch(function () {
                    if (i + 1 >= CANDIDATOS.length) throw new Error('Não foi possível carregar o catálogo. Verifique se o arquivo do catálogo está publicado e tente novamente.');
                    return tentar(i + 1);
                });
            }
            return tentar(0).catch(function (erro) {
                return carregarCopia().then(aplicarModelo, function () { throw erro; });
            });
        }).catch(function (erro) {
            erroCarregamento = erro;
            if (!S) aviso(erro.message || 'Não foi possível carregar o catálogo.');
            throw erro;
        });
        promessaCarregamento.catch(function () {});
    }
    iniciar();
})();

/* Registro da tela no roteador administrativo. */
window.Admin = window.Admin || {};
window.Admin.Telas = window.Admin.Telas || {};
window.Admin.Telas.catalogo = {
    titulo: 'Catálogo',
    subtitulo: 'Categorias, produtos, fotos e preços',
    permissao: 'catalogo.gerenciar'
};
