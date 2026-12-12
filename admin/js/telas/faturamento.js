(function (raiz) {
    'use strict';

    var A = raiz.Admin;
    var UI = A.UI, R = A.Regras, $ = UI.$, esc = UI.esc, D = UI.Datas;
    var CHAVE_SENHA = 'adm_senha_faturamento';
    var CHAVE_DESBLOQUEIO = 'adm_faturamento_desbloqueado';
    var CHAVE_TENTATIVAS = 'adm_faturamento_tentativas';
    var CHAVE_MIGRACAO_SENHA = 'adm_faturamento_senha_migrada_v2';
    var desbloqueado = false;
    var promessaMigrarSenha = null;

    function hoje() { return D.hoje(); }
    function periodoHoje() { var h = hoje(); return [h, h]; }
    function periodoMes() { var h = hoje(); return [h.slice(0, 8) + '01', h]; }

    function dataRegistro(registro) {
        return new Date(registro.saida || registro.entrada || 0);
    }
    function diaRegistro(registro) {
        return D.paraInputData(dataRegistro(registro));
    }
    function moeda(valor) { return R.formatarMoeda(Number(valor) || 0); }

    function lerTentativas() {
        try { return JSON.parse(localStorage.getItem(CHAVE_TENTATIVAS)) || { erros: 0, ate: 0 }; }
        catch (e) { return { erros: 0, ate: 0 }; }
    }
    function gravarTentativas(v) {
        try { localStorage.setItem(CHAVE_TENTATIVAS, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ }
    }

    function senhaConfigurada() {
        try { return localStorage.getItem(CHAVE_SENHA); } catch (e) { return null; }
    }
    function prepararSenha() {
        if (promessaMigrarSenha) return promessaMigrarSenha.then(senhaConfigurada);
        var registro = senhaConfigurada();
        var migrado = false;
        try { migrado = localStorage.getItem(CHAVE_MIGRACAO_SENHA) === '1'; } catch (e) { /* leitura opcional */ }
        if (migrado || !registro) {
            promessaMigrarSenha = Promise.resolve();
            return Promise.resolve(registro);
        }
        promessaMigrarSenha = A.Seguranca.verificarSenha('faturamento', { senha: registro }).then(function (eraPadraoAutomatico) {
            try {
                if (eraPadraoAutomatico) {
                    localStorage.removeItem(CHAVE_SENHA);
                    sessionStorage.removeItem(CHAVE_DESBLOQUEIO);
                    desbloqueado = false;
                }
                localStorage.setItem(CHAVE_MIGRACAO_SENHA, '1');
            } catch (e) {
                throw new Error('Não foi possível atualizar a configuração da senha do faturamento neste navegador.');
            }
        });
        return promessaMigrarSenha.then(senhaConfigurada);
    }

    function desbloquear(e) {
        e.preventDefault();
        var bloqueio = lerTentativas();
        if (bloqueio.ate > Date.now()) {
            var min = Math.ceil((bloqueio.ate - Date.now()) / 60000);
            $('fat-senha-erro').textContent = 'Área bloqueada por ' + min + ' minuto(s).';
            $('fat-senha-erro').classList.remove('hidden');
            return;
        }
        var senha = $('fat-senha').value;
        prepararSenha().then(function (registro) {
            if (!registro) {
                atualizarFormularioSenha();
                $('fat-senha-erro').textContent = 'A senha ainda não foi definida. Configure-a em Configurações > Senha do Faturamento.';
                $('fat-senha-erro').classList.remove('hidden');
                return false;
            }
            return A.Seguranca.verificarSenha(senha, { senha: registro });
        }).then(function (ok) {
            if (ok === false && !senhaConfigurada()) return;
            if (!ok) {
                var atual = lerTentativas();
                atual.erros = (atual.erros || 0) + 1;
                if (atual.erros >= 5) {
                    atual.erros = 0;
                    atual.ate = Date.now() + 15 * 60000;
                    gravarTentativas(atual);
                    $('fat-senha-erro').textContent = 'Senha incorreta. Área bloqueada por 15 minutos.';
                } else {
                    gravarTentativas(atual);
                    $('fat-senha-erro').textContent = 'Senha incorreta. Tentativas restantes: ' + (5 - atual.erros) + '.';
                }
                $('fat-senha-erro').classList.remove('hidden');
                $('fat-senha').select();
                return;
            }
            gravarTentativas({ erros: 0, ate: 0 });
            desbloqueado = true;
            try { sessionStorage.setItem(CHAVE_DESBLOQUEIO, '1'); } catch (e) { /* sem sessão */ }
            $('fat-senha').value = '';
            $('fat-senha-erro').classList.add('hidden');
            mostrarConteudo();
            A.Auditoria.registrar('FATURAMENTO_ABERTO', {});
            renderizar();
        });
    }

    function mostrarConteudo() {
        $('fat-bloqueado').classList.toggle('hidden', desbloqueado);
        $('fat-conteudo').classList.toggle('hidden', !desbloqueado);
    }

    function atualizarFormularioSenha() {
        var configurada = !!senhaConfigurada();
        $('form-fat-senha').classList.toggle('hidden', !configurada);
        $('fat-senha-nao-configurada').classList.toggle('hidden', configurada);
    }

    function bloqueioSessao() {
        try { desbloqueado = sessionStorage.getItem(CHAVE_DESBLOQUEIO) === '1'; }
        catch (e) { desbloqueado = false; }
    }

    function periodoAtual() {
        var de = $('fat-de').value;
        var ate = $('fat-ate').value;
        if (!de) de = periodoHoje()[0];
        if (!ate) ate = periodoHoje()[1];
        if (de > ate) ate = de;
        $('fat-de').value = de;
        $('fat-ate').value = ate;
        $('fat-de').max = hoje();
        $('fat-ate').max = hoje();
        return [de, ate];
    }

    function calcular() {
        var periodo = periodoAtual();
        var historico = A.Dados.historico();
        var registros = historico.filter(function (r) {
            var dia = diaRegistro(r);
            return dia >= periodo[0] && dia <= periodo[1];
        }).sort(function (a, b) { return new Date(b.saida || 0) - new Date(a.saida || 0); });

        var total = 0;
        var pagamentos = {};
        var porDia = {};
        registros.forEach(function (r) {
            var valor = Number(r.valor) || 0;
            var pagamento = r.pagamento || 'Não informado';
            var dia = diaRegistro(r);
            total += valor;
            pagamentos[pagamento] = (pagamentos[pagamento] || 0) + valor;
            porDia[dia] = porDia[dia] || { dia: dia, valor: 0, qtd: 0 };
            porDia[dia].valor += valor;
            porDia[dia].qtd += 1;
        });

        var dias = Object.keys(porDia).sort().map(function (dia) { return porDia[dia]; });
        var nDias = dias.length;
        var ticket = registros.length ? total / registros.length : 0;
        return { periodo: periodo, registros: registros, total: total, ticket: ticket, pagamentos: pagamentos, dias: dias, nDias: nDias };
    }

    function kpi(rotulo, valor, detalhe, icone, cor) {
        return '<div class="kpi"><div class="kpi-topo"><span>' + esc(rotulo) + '</span><i class="' + icone + ' kpi-icone ' + cor + '"></i></div>' +
            '<strong>' + esc(valor) + '</strong><small>' + esc(detalhe) + '</small></div>';
    }

    function renderizar() {
        if (!desbloqueado) { mostrarConteudo(); return; }
        var d = calcular();
        $('fat-kpis').innerHTML =
            kpi('Faturamento', moeda(d.total), 'Período: ' + D.dataBR(d.periodo[0]) + ' a ' + D.dataBR(d.periodo[1]), 'ri-money-dollar-circle-fill', 'verde') +
            kpi('Saídas pagas', String(d.registros.length), d.nDias ? 'Média/dia: ' + (d.registros.length / d.nDias).toFixed(1).replace('.', ',') : 'Sem movimentos', 'ri-logout-circle-r-fill', 'amarelo') +
            kpi('Ticket médio', d.registros.length ? moeda(d.ticket) : '—', 'Por veículo pago', 'ri-bill-line', 'azul') +
            kpi('Média diária', d.nDias ? moeda(d.total / d.nDias) : '—', d.nDias + ' dia(s) com saída', 'ri-calendar-check-line', 'escuro');

        UI.grafico.barras($('fat-graf-dias'), d.dias.map(function (x) {
            return { rotulo: D.diaMes(x.dia), valor: x.valor, dica: D.diaMes(x.dia) + ': ' + moeda(x.valor) + ' em ' + x.qtd + ' saída(s)' };
        }), { formatar: function (v) { return 'R$ ' + Math.round(v); }, rotuloA11y: 'Faturamento por dia' });

        var linhasPgto = Object.keys(d.pagamentos).map(function (nome) {
            return { nome: nome, valor: d.pagamentos[nome] };
        }).sort(function (a, b) { return b.valor - a.valor; });
        $('fat-pagamentos').innerHTML = linhasPgto.length
            ? linhasPgto.map(function (p) {
                var percentual = d.total ? Math.round(p.valor / d.total * 100) : 0;
                return '<div class="linha-compacta"><div><strong>' + esc(p.nome) + '</strong><small>' + percentual + '%</small></div><b>' + moeda(p.valor) + '</b></div>';
            }).join('')
            : UI.vazio('ri-wallet-3-line', 'Sem pagamentos no período.');

        if (!d.registros.length) {
            $('fat-lista').innerHTML = UI.vazio('ri-file-list-3-line', 'Nenhuma saída paga no período.');
            return;
        }
        $('fat-lista').innerHTML = '<div class="tabela-envoltorio"><table class="tabela"><thead><tr>' +
            '<th>Data</th><th>Placa</th><th>Motorista</th><th>Pagamento</th><th>Permanência</th><th class="num">Valor</th></tr></thead><tbody>' +
            d.registros.map(function (r) {
                return '<tr><td class="nw">' + esc(D.dataHora(r.saida || r.entrada)) + '</td>' +
                    '<td><span class="placa">' + esc(R.formatarPlaca(r.placa)) + '</span></td>' +
                    '<td>' + esc(r.nome || '') + '</td><td>' + esc(r.pagamento || 'Não informado') + '</td>' +
                    '<td>' + R.formatarDuracao(Number(r.minutos) || 0) + '</td>' +
                    '<td class="num font-bold">' + moeda(r.valor) + '</td></tr>';
            }).join('') + '</tbody></table></div>';
        $('fat-lista').dataset.periodo = d.periodo.join('|');
    }

    function exportarCSV() {
        var d = calcular();
        if (!d.registros.length) { UI.toast('Não há movimentações no período.', 'info'); return; }
        var linhas = [
            ['Faturamento', D.dataBR(d.periodo[0]) + ' a ' + D.dataBR(d.periodo[1])],
            ['Total', moeda(d.total).replace('R$ ', '')],
            [],
            ['Data', 'Placa', 'Motorista', 'Pagamento', 'Permanência (min)', 'Valor (R$)']
        ].concat(d.registros.map(function (r) {
            return [
                D.dataHora(r.saida || r.entrada),
                R.formatarPlaca(r.placa),
                r.nome || '',
                r.pagamento || '',
                Number(r.minutos) || 0,
                (Number(r.valor) || 0).toFixed(2).replace('.', ',')
            ];
        }));
        var nome = 'faturamento-' + d.periodo[0] + '_a_' + d.periodo[1] + '.csv';
        UI.baixarCSV(nome, linhas);
        A.Auditoria.registrar('FATURAMENTO_EXPORTADO', { arquivo: nome, registros: d.registros.length, total: d.total });
        UI.toast('Faturamento exportado.');
    }

    function imprimir() {
        var d = calcular();
        var html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Faturamento</title>' +
            '<style>body{font-family:Arial,sans-serif;margin:24px;color:#111}h1{margin:0}header{border-bottom:3px solid #2563eb;padding-bottom:12px}.resumo{display:flex;gap:20px;flex-wrap:wrap;margin:16px 0}.resumo b{font-size:20px}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #ddd;padding:7px;text-align:left}th{text-align:left}@media print{button{display:none}}</style></head><body>' +
            '<header><h1>CHAVEIRO SENADOR</h1><p>Relatório de Faturamento</p></header>' +
            '<p><strong>Período:</strong> ' + D.dataBR(d.periodo[0]) + ' a ' + D.dataBR(d.periodo[1]) + '</p>' +
            '<div class="resumo"><span><small>Faturamento</small><br><b>' + moeda(d.total) + '</b></span>' +
            '<span><small>Saídas pagas</small><br><b>' + d.registros.length + '</b></span>' +
            '<span><small>Ticket médio</small><br><b>' + (d.registros.length ? moeda(d.ticket) : '—') + '</b></span></div>' +
            '<table><thead><tr><th>Data</th><th>Placa</th><th>Motorista</th><th>Pagamento</th><th>Permanência</th><th>Valor</th></tr></thead><tbody>' +
            d.registros.map(function (r) {
                return '<tr><td>' + esc(D.dataHora(r.saida || r.entrada)) + '</td><td>' + esc(R.formatarPlaca(r.placa)) + '</td><td>' + esc(r.nome || '') + '</td>' +
                    '<td>' + esc(r.pagamento || '') + '</td><td>' + R.formatarDuracao(Number(r.minutos) || 0) + '</td><td>' + moeda(r.valor) + '</td></tr>';
            }).join('') + '</tbody></table>' +
            '<script>window.onload=function(){window.print()}<\\/script></body></html>';
        var aba = window.open('', '_blank');
        if (!aba) { UI.toast('Permita pop-ups para imprimir o faturamento.', 'erro'); return; }
        aba.document.open();
        aba.document.write(html);
        aba.document.close();
    }

    A.Telas = A.Telas || {};
    A.Telas.faturamento = {
        titulo: 'Faturamento',
        subtitulo: 'Área financeira protegida por senha',
        permissao: 'faturamento.ver',
        prepararSenha: prepararSenha,
        renderizar: function () {
            bloqueioSessao();
            mostrarConteudo();
            prepararSenha().then(function () {
                atualizarFormularioSenha();
                if (!senhaConfigurada()) {
                    desbloqueado = false;
                    try { sessionStorage.removeItem(CHAVE_DESBLOQUEIO); } catch (e) { /* sem sessão */ }
                    mostrarConteudo();
                }
                if (desbloqueado) renderizar();
            });
        },
        iniciar: function () {
            $('form-fat-senha').addEventListener('submit', desbloquear);
            $('btn-fat-bloquear').addEventListener('click', function () {
                desbloqueado = false;
                try { sessionStorage.removeItem(CHAVE_DESBLOQUEIO); } catch (e) { /* sem sessão */ }
                $('fat-senha').value = '';
                mostrarConteudo();
            });
            $('fat-de').value = periodoHoje()[0];
            $('fat-ate').value = periodoHoje()[1];
            ['fat-de', 'fat-ate'].forEach(function (id) { $(id).addEventListener('change', renderizar); });
            $('btn-fat-hoje').addEventListener('click', function () { var p = periodoHoje(); $('fat-de').value = p[0]; $('fat-ate').value = p[1]; renderizar(); });
            $('btn-fat-mes').addEventListener('click', function () { var p = periodoMes(); $('fat-de').value = p[0]; $('fat-ate').value = p[1]; renderizar(); });
            $('btn-fat-csv').addEventListener('click', exportarCSV);
            $('btn-fat-imprimir').addEventListener('click', imprimir);
            bloqueioSessao();
            mostrarConteudo();
            prepararSenha().then(atualizarFormularioSenha).catch(function (erro) {
                $('fat-senha-erro').textContent = erro.message;
                $('fat-senha-erro').classList.remove('hidden');
            });
        }
    };
})(window);
