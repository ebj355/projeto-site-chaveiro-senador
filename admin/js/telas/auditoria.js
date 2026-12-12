(function (raiz) {
    'use strict';

    var A = raiz.Admin;
    var UI = A.UI, $ = UI.$, esc = UI.esc, D = UI.Datas;
    var POR_PAGINA = 50;
    var mostrando = POR_PAGINA;

    function filtros() {
        return {
            de: $('aud-de').value,
            ate: $('aud-ate').value,
            usuario: $('aud-usuario').value,
            acao: $('aud-acao').value,
            ordenar: 'data_desc',
            porPagina: 500,
            pagina: 1
        };
    }

    function preencherFiltros() {
        var selU = $('aud-usuario');
        var selA = $('aud-acao');
        var uAtual = selU.value;
        var aAtual = selA.value;
        var usuarios = A.Auditoria.usuarios();
        Promise.resolve(usuarios).then(function (lista) {
            var usuariosOrd = Array.isArray(lista) ? lista : [];
            selU.innerHTML = '<option value="">Todos</option>' + usuariosOrd.map(function (u) {
                return '<option value="' + esc(u) + '">' + esc(u) + '</option>';
            }).join('');
            if (usuariosOrd.indexOf(uAtual) >= 0) selU.value = uAtual;
        });
        selA.innerHTML = '<option value="">Todas</option>' +
            '<option value="login_sucesso">Login realizado</option>' +
            '<option value="login_falha">Login inválido</option>' +
            '<option value="login_bloqueado">Login bloqueado</option>' +
            '<option value="logout">Logout</option>' +
            '<option value="auditoria_exportada">Auditoria exportada</option>' +
            '<option value="auditoria_export">Exportação limitada</option>';
        if (aAtual) selA.value = aAtual;
    }

    function mostrarIntegridade(res, manual) {
        var ok = res && res.ok;
        $('aud-integridade').innerHTML = ok
            ? '<div class="integridade ok"><i class="ri-shield-check-fill"></i><div><strong>Integridade OK.</strong> ' +
              res.total + ' registro(s) conferido(s); a cadeia está íntegra' + (manual ? ' (verificado agora).' : '.') + '</div></div>'
            : '<div class="integridade falha"><i class="ri-alarm-warning-fill"></i><div><strong>Atenção: possível adulteração.</strong> ' +
              esc(res && res.motivo ? res.motivo : 'Não foi possível verificar a cadeia.') + '</div></div>';
    }

    function rotuloAcao(acao) {
        var criticas = ['login_bloqueado', 'acesso_negado'];
        var alertas = ['login_falha', 'auditoria_exportada', 'auditoria_export'];
        var gravidade = criticas.indexOf(acao) >= 0 ? 'critico' : (alertas.indexOf(acao) >= 0 ? 'alerta' : 'info');
        return '<span class="gravidade gravidade-' + gravidade + '">' + esc(A.Auditoria.rotulo(acao)) + '</span>';
    }

    function detalhesTexto(detalhes) {
        if (!detalhes) return '—';
        if (typeof detalhes === 'string') return detalhes;
        return Object.keys(detalhes).map(function (k) {
            return k + ': ' + String(detalhes[k]);
        }).join(' · ');
    }

    function renderizar() {
        preencherFiltros();
        var promVerificar = A.Auditoria.verificar();
        Promise.resolve(promVerificar).then(function (res) { mostrarIntegridade(res, false); });

        var f = filtros();
        f.porPagina = mostrando;
        Promise.resolve(A.Auditoria.consultar(f)).then(function (res) {
            var linhas = res && res.linhas ? res.linhas : [];
            var total = res && res.total != null ? res.total : linhas.length;
            var paginas = res && res.paginas ? res.paginas : 1;
            $('aud-qtd').textContent = total + ' registro(s) encontrado(s)';
            $('btn-aud-mais').classList.toggle('hidden', mostrando >= total || linhas.length >= total);

            if (!linhas.length) {
                $('lista-auditoria').innerHTML = UI.vazio('ri-file-shield-2-line', 'Nenhum registro no filtro.');
                return;
            }

            var tabela = '<div class="hidden md:block tabela-envoltorio"><table class="tabela"><thead><tr>' +
                '<th>Nº</th><th>Data/hora</th><th>Usuário</th><th>Ação</th><th>Detalhes/IP</th><th>Hash</th></tr></thead><tbody>' +
                linhas.map(function (r) {
                    var hash = r.hash || '';
                    return '<tr><td class="nw text-gray-500">' + esc(r.id || '') + '</td>' +
                        '<td class="nw">' + esc(A.Auditoria.formatarData(r.criado_em)) + '</td>' +
                        '<td class="font-semibold">' + esc(r.usuario || 'sistema') + '</td>' +
                        '<td>' + rotuloAcao(r.acao) + '</td>' +
                        '<td class="text-sm text-gray-700 break-words" style="max-width:280px">' +
                        esc(detalhesTexto(r.detalhes)) + (r.ip ? ' · IP: ' + esc(r.ip) : '') + '</td>' +
                        '<td class="hash" title="' + esc(hash) + '">' + esc(hash.slice(0, 12)) + '…</td></tr>';
                }).join('') + '</tbody></table></div>';

            var cartoes = '<div class="md:hidden space-y-3">' + linhas.map(function (r) {
                var hash = r.hash || '';
                return '<div class="cartao-lista"><div class="flex items-start justify-between gap-2">' + rotuloAcao(r.acao) +
                    '<span class="text-xs text-gray-500 nw">nº ' + esc(r.id || '') + ' · ' + esc(A.Auditoria.formatarData(r.criado_em)) + '</span></div>' +
                    '<p class="font-semibold text-gray-900 mt-2">' + esc(r.usuario || 'sistema') + '</p>' +
                    '<p class="text-sm text-gray-700 break-words">' + esc(detalhesTexto(r.detalhes)) + (r.ip ? ' · IP: ' + esc(r.ip) : '') + '</p>' +
                    '<p class="hash mt-1">' + esc(hash.slice(0, 16)) + '…</p></div>';
            }).join('') + '</div>';

            $('lista-auditoria').innerHTML = tabela + cartoes;
        }).catch(function (e) {
            $('lista-auditoria').innerHTML = UI.vazio('ri-error-warning-line', 'Não foi possível consultar a auditoria.');
            UI.toast(e.message || 'Erro na auditoria.', 'erro');
        });
    }

    function exportarCSV() {
        if (!A.Sessao.exigir('auditoria.exportar')) return;
        Promise.resolve(A.Auditoria.exportarCsv(filtros())).then(function (resultado) {
            if (resultado && resultado.url) {
                window.open(resultado.url, '_blank');
                UI.toast('Exportação enviada ao servidor.');
                return;
            }
            if (!resultado || !resultado.conteudo) {
                UI.toast('Não há registros para exportar.', 'info');
                return;
            }
            UI.baixarArquivo(resultado.nome, resultado.conteudo, 'text/csv;charset=utf-8');
            UI.toast('Auditoria exportada.');
            renderizar();
        }).catch(function (e) {
            UI.toast(e.message || 'Não foi possível exportar.', 'erro');
        });
    }

    A.Telas = A.Telas || {};
    A.Telas.auditoria = {
        titulo: 'Auditoria',
        subtitulo: 'Quem fez o quê e quando',
        permissao: 'auditoria.ver',
        renderizar: renderizar,
        iniciar: function () {
            ['aud-de', 'aud-ate', 'aud-usuario', 'aud-acao'].forEach(function (id) {
                $(id).addEventListener('change', function () { mostrando = POR_PAGINA; renderizar(); });
            });
            $('btn-aud-mais').addEventListener('click', function () { mostrando += POR_PAGINA; renderizar(); });
            $('btn-aud-csv').addEventListener('click', exportarCSV);
            $('btn-aud-verificar').addEventListener('click', function () {
                if (!A.Sessao.exigir('auditoria.ver')) return;
                Promise.resolve(A.Auditoria.verificar()).then(function (res) {
                    mostrarIntegridade(res, true);
                    A.Auditoria.registrar('auditoria_verificada', res.ok ? 'cadeia íntegra' : 'possível adulteração');
                    UI.toast(res.ok ? 'Integridade confirmada.' : 'Foram encontradas alterações na auditoria!', res.ok ? 'sucesso' : 'erro');
                });
            });
        }
    };
})(window);
