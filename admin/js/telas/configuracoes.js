/**
 * =====================================================================
 * TELAS/CONFIGURACOES.JS - CONFIGURAÇÕES (somente Administrador)
 * =====================================================================
 *   - Tabela de preços (mínimo, hora adicional, tolerância) com
 *     simulação ao vivo; grava antes/depois na auditoria
 *   - Número de vagas (ocupação mostrada no Painel)
 *   - Backup: baixa um arquivo .json com todos os dados do painel e
 *     restaura a partir dele (com confirmação). Ambos vão para a auditoria.
 *
 * Exposto em: window.Admin.Telas.config
 * =====================================================================
 */
(function (raiz) {
    'use strict';

    var A = raiz.Admin;
    var UI = A.UI, R = A.Regras, $ = UI.$, D = UI.Datas;
    var CHAVE_ULTIMO_BACKUP = 'adm_ultimo_backup';
    var CHAVE_SENHA_FATURAMENTO = 'adm_senha_faturamento';
    var VERSAO_BACKUP = 2;
    var CHAVES_ORCAMENTOS = { clientes: 'chaveiro_clientes_v1', orcamentos: 'chaveiro_orcamentos_v2', favoritos: 'chaveiro_favoritos_v1' };

    /* ---------------- preços ---------------- */

    function lerPrecos() {
        return {
            valorMinimo: parseFloat($('cfg-minimo').value),
            valorHoraAdicional: parseFloat($('cfg-adicional').value),
            toleranciaMin: parseInt($('cfg-tolerancia').value, 10)
        };
    }

    /** Retorna '' se os preços são válidos, ou a mensagem de erro. */
    function validarPrecos(c) {
        if (isNaN(c.valorMinimo) || c.valorMinimo < 0 || c.valorMinimo > 999) return 'Informe um valor até 1 hora entre R$ 0 e R$ 999.';
        if (isNaN(c.valorHoraAdicional) || c.valorHoraAdicional < 0 || c.valorHoraAdicional > 999) return 'Informe um valor de hora adicional entre R$ 0 e R$ 999.';
        if (isNaN(c.toleranciaMin) || c.toleranciaMin < 0 || c.toleranciaMin > 59) return 'A tolerância deve ficar entre 0 e 59 minutos.';
        return '';
    }

    /** Mostra quanto custariam algumas permanências com os valores digitados. */
    function simular() {
        var c = lerPrecos();
        if (validarPrecos(c)) { $('simulacao').innerHTML = '<p class="dica-campo">Preencha valores válidos para ver a simulação.</p>'; return; }
        $('simulacao').innerHTML = [60, 61, 120, 180, 480].map(function (m) {
            return '<div><small>' + (m === 61 ? '1h01' : R.formatarDuracao(m)) + '</small><strong>' + R.formatarMoeda(R.calcularValorPorMinutos(m, c)) + '</strong></div>';
        }).join('');
    }

    /** Valida e grava a tabela de preços; a auditoria guarda o antes e o depois. */
    function salvarPrecos(e) {
        e.preventDefault();
        if (!A.Sessao.exigir('config.alterar')) return;
        var nova = lerPrecos();
        var erro = validarPrecos(nova);
        UI.erroForm('cfg-erro', erro);
        if (erro) return;
        var antiga = A.Dados.config();
        A.Dados.salvar(A.Dados.CHAVES.config, Object.assign({}, antiga, nova));
        A.Auditoria.registrar('CONFIG_ALTERADA', {
            antes: R.formatarMoeda(antiga.valorMinimo) + ' + ' + R.formatarMoeda(antiga.valorHoraAdicional) + '/h, tol. ' + antiga.toleranciaMin + 'min',
            depois: R.formatarMoeda(nova.valorMinimo) + ' + ' + R.formatarMoeda(nova.valorHoraAdicional) + '/h, tol. ' + nova.toleranciaMin + 'min'
        });
        UI.toast('Tabela de preços salva. Vale para as próximas saídas.');
    }

    /* ---------------- vagas ---------------- */

    function salvarVagas(e) {
        e.preventDefault();
        if (!A.Sessao.exigir('config.alterar')) return;
        var vagas = parseInt($('cfg-vagas').value, 10);
        if (isNaN(vagas) || vagas < 1 || vagas > 999) { UI.toast('Informe um número de vagas entre 1 e 999.', 'erro'); return; }
        var cfg = A.Dados.config();
        A.Auditoria.registrar('CONFIG_ALTERADA', { antes: cfg.vagas + ' vagas', depois: vagas + ' vagas' });
        cfg.vagas = vagas;
        A.Dados.salvar(A.Dados.CHAVES.config, cfg);
        UI.toast('Número de vagas salvo.');
    }

    /* ---------------- senha exclusiva do faturamento ---------------- */

    function salvarSenhaFaturamento(e) {
        e.preventDefault();
        if (!A.Sessao.exigir('config.alterar')) return;
        var nova = $('cfg-fat-nova').value;
        var confirmar = $('cfg-fat-confirmar').value;
        var erro = '';
        erro = A.Seguranca.validarSenhaForte(nova, '');
        if (!erro && nova !== confirmar) erro = 'As duas senhas não conferem.';
        UI.erroForm('cfg-fat-erro', erro);
        if (erro) return;
        A.Seguranca.hashSenha(nova).then(function (registro) {
            try {
                localStorage.setItem(CHAVE_SENHA_FATURAMENTO, registro);
                sessionStorage.removeItem('adm_faturamento_desbloqueado');
            } catch (x) {
                UI.toast('Não foi possível salvar a senha neste navegador.', 'erro');
                return;
            }
            A.Auditoria.registrar('CONFIG_ALTERADA', { recurso: 'Senha de faturamento' });
            $('cfg-fat-nova').value = '';
            $('cfg-fat-confirmar').value = '';
            $('cfg-fat-status').textContent = 'Senha configurada neste navegador. Para trocá-la, defina e confirme uma nova senha.';
            UI.toast('Senha do faturamento alterada.');
        });
    }

    /* ---------------- backup ---------------- */

    function mostrarUltimoBackup() {
        var ultimo = null;
        try { ultimo = localStorage.getItem(CHAVE_ULTIMO_BACKUP); } catch (e) { /* sem armazenamento */ }
        $('backup-ultimo').textContent = ultimo ? 'Último backup baixado neste navegador: ' + D.dataHora(ultimo) + '.' : 'Nenhum backup baixado ainda neste navegador.';
    }

    /** Pergunta a senha do arquivo (opcional) e chama aoConfirmar(senha). Senha vazia = backup sem criptografia. */
    function pedirSenhaBackup(aoConfirmar) {
        var html = '<label for="bkp-senha" class="rotulo">Senha do arquivo (opcional)</label>' +
            '<input id="bkp-senha" type="password" class="campo" autocomplete="new-password" maxlength="128">' +
            '<p class="erro-campo" data-erro="bkp-senha"></p>' +
            '<p class="text-xs text-gray-500 mt-2">Com senha, o backup é criptografado: ninguém lê o arquivo sem ela. ' +
            'Guarde a senha em lugar seguro, pois sem ela não é possível restaurar. Deixe em branco para baixar sem criptografia.</p>';
        UI.confirmar('Baixar backup', 'O arquivo terá todos os dados do painel, incluindo o histórico financeiro e as senhas (protegidas por hash).', function () {
            var senha = $('bkp-senha').value;
            if (senha) {
                var erro = A.Seguranca.validarSenhaForte(senha, '');
                if (erro) { UI.erroCampo('bkp-senha', erro); return false; }
            }
            // abre o download depois que esta janela fecha
            setTimeout(function () { aoConfirmar(senha); }, 150);
        }, { rotulo: 'Baixar backup', estilo: 'normal', htmlExtra: html });
        setTimeout(function () { var c = $('bkp-senha'); if (c) c.focus(); }, 60);
    }

    /** Gera o arquivo .json com todos os dados do painel e baixa no computador. */
    function exportarBackup() {
        if (!A.Sessao.exigir('config.backup')) return;
        pedirSenhaBackup(gerarBackup);
    }

    function gerarBackup(senhaArquivo) {
        if (!A.Sessao.exigir('config.backup')) return;
        var K = A.Dados.CHAVES;
        var dados = {
            sistema: 'chaveiro-senador-painel',
            versao: VERSAO_BACKUP,
            geradoEm: new Date().toISOString(),
            geradoPor: A.Sessao.usuarioAtual().login,
            usuarios: A.Dados.usuarios(),
            patio: A.Dados.patio(),
            historico: A.Dados.historico(),
            config: A.Dados.ler(K.config, {}),
            senhaFaturamento: A.Dados.ler(K.senhaFaturamento, null),
            auditoria: A.Auditoria.listar(),
            ancora: A.Auditoria.ancora()
        };
        Object.keys(CHAVES_ORCAMENTOS).forEach(function (campo) { dados[campo] = A.Dados.ler(CHAVES_ORCAMENTOS[campo], null); });
        A.Auditoria.registrar('BACKUP_EXPORTADO', { patio: dados.patio.length, historico: dados.historico.length, criptografado: senhaArquivo ? 'sim' : 'não' });
        var catalogo = window.CatalogoBackup ? window.CatalogoBackup.exportar() : Promise.resolve(null);
        catalogo.then(function (c) {
            dados.catalogo = c;
            dados.auditoria = A.Auditoria.listar(); // inclui o registro do próprio backup
            var nome = 'backup-chaveiro-senador-' + D.hoje() + (senhaArquivo ? '-criptografado' : '') + '.json';
            var pronto = senhaArquivo
                ? A.Seguranca.cifrar(JSON.stringify(dados), senhaArquivo).then(function (env) { return JSON.stringify(env); })
                : Promise.resolve(JSON.stringify(dados, null, 2));
            pronto.then(function (texto) {
                UI.baixarArquivo(nome, texto, 'application/json');
                try { localStorage.setItem(CHAVE_ULTIMO_BACKUP, new Date().toISOString()); } catch (e) { /* sem armazenamento */ }
                mostrarUltimoBackup();
                window.dispatchEvent(new Event('backup-feito'));
                UI.toast('Backup baixado: ' + nome);
            }).catch(function (e) { UI.toast(e.message || 'Não foi possível criptografar o backup.', 'erro'); });
        });
    }

    /** Confere se o arquivo tem o formato esperado. Retorna '' ou o erro. */
    function validarBackup(b) {
        if (!b || typeof b !== 'object' || Array.isArray(b) || b.sistema !== 'chaveiro-senador-painel') return 'Este arquivo não é um backup do painel.';
        if (!Number.isInteger(b.versao) || b.versao < 1) return 'Versão do backup inválida.';
        if (b.versao > VERSAO_BACKUP) return 'Backup feito por uma versão mais nova do painel.';
        if (!Array.isArray(b.usuarios) || !Array.isArray(b.patio) || !Array.isArray(b.historico) || !Array.isArray(b.auditoria)) return 'Backup incompleto ou corrompido.';
        var objetos = function (lista, campos) {
            return Array.isArray(lista) && lista.every(function (x) {
                return x && typeof x === 'object' && !Array.isArray(x) && campos.every(function (c) { return typeof x[c] === 'string' && x[c]; });
            });
        };
        if (!objetos(b.usuarios, ['id', 'login']) || !objetos(b.patio, ['placa']) || !objetos(b.historico, ['placa']) ||
            (b.clientes && !objetos(b.clientes, ['id', 'nome'])) || (b.orcamentos && !objetos(b.orcamentos, ['id']))) {
            return 'Backup com registros inválidos. Nada foi alterado.';
        }
        if (!b.usuarios.some(function (u) { return u.perfil === 'admin' && u.ativo !== false; })) return 'O backup não tem nenhum Administrador ativo.';
        if (!b.config || typeof b.config !== 'object' || Array.isArray(b.config)) return 'Configurações inválidas no backup.';

        var numeroFinito = function (n) { return typeof n === 'number' && Number.isFinite(n); };
        var campoNumericoValido = function (obj, campo, inteiro) {
            return !Object.prototype.hasOwnProperty.call(obj, campo) ||
                (numeroFinito(obj[campo]) && (!inteiro || Number.isInteger(obj[campo])));
        };
        if (!b.historico.every(function (r) {
            if (!campoNumericoValido(r, 'minutos', true) || !campoNumericoValido(r, 'valor', false) ||
                !campoNumericoValido(r, 'valorRecebido', false) || !campoNumericoValido(r, 'troco', false)) return false;
            if (Object.prototype.hasOwnProperty.call(r, 'pagamento') &&
                !['Dinheiro', 'Cartão', 'Pix'].includes(r.pagamento)) return false;
            if (!Object.prototype.hasOwnProperty.call(r, 'tabela')) return true;
            var t = r.tabela;
            return t && typeof t === 'object' && !Array.isArray(t) &&
                ['valorMinimo', 'valorHoraAdicional', 'toleranciaMin'].every(function (campo) {
                    return Object.prototype.hasOwnProperty.call(t, campo);
                }) &&
                numeroFinito(t.valorMinimo) && t.valorMinimo >= 0 && t.valorMinimo <= 999 &&
                numeroFinito(t.valorHoraAdicional) && t.valorHoraAdicional >= 0 && t.valorHoraAdicional <= 999 &&
                Number.isInteger(t.toleranciaMin) && t.toleranciaMin >= 0 && t.toleranciaMin <= 59;
        })) return 'Valores inválidos no histórico do backup.';

        var itensValidos = function (itens) {
            return Array.isArray(itens) && itens.every(function (i) {
                return i && typeof i === 'object' && !Array.isArray(i) &&
                    campoNumericoValido(i, 'qtd', true) && campoNumericoValido(i, 'valor', false);
            });
        };
        if (b.orcamentos && !b.orcamentos.every(function (o) {
            return (!Object.prototype.hasOwnProperty.call(o, 'total') || numeroFinito(o.total)) &&
                (!Object.prototype.hasOwnProperty.call(o, 'produtos') || itensValidos(o.produtos)) &&
                (!Object.prototype.hasOwnProperty.call(o, 'extras') || itensValidos(o.extras));
        })) return 'Valores inválidos nos orçamentos do backup.';

        if (Object.prototype.hasOwnProperty.call(b, 'geradoEm') && typeof b.geradoEm !== 'string') return 'Data do backup inválida.';
        return '';
    }

    /** Lê um backup .json, valida, pede confirmação e substitui os dados atuais. */
    function importarBackup(arquivo) {
        if (!arquivo || !A.Sessao.exigir('config.backup')) return;
        if (arquivo.size > 100 * 1024 * 1024) { UI.toast('Arquivo muito grande para um backup do painel.', 'erro'); return; }
        var leitor = new FileReader();
        leitor.onload = function () {
            var b;
            try { b = JSON.parse(leitor.result); } catch (e) { UI.toast('Arquivo inválido: não é um JSON.', 'erro'); return; }
            if (b && b.sistema === A.Seguranca.FORMATO_CIFRADO) { pedirSenhaRestauro(b, arquivo); return; }
            restaurarDe(b, arquivo);
        };
        leitor.readAsText(arquivo);
    }

    /** Backup criptografado: pede a senha, abre o arquivo e segue o fluxo normal de restauração. */
    function pedirSenhaRestauro(envelope, arquivo) {
        var html = '<label for="bkp-abrir" class="rotulo">Senha do backup</label>' +
            '<input id="bkp-abrir" type="password" class="campo" autocomplete="off" maxlength="128">' +
            '<p class="erro-campo" data-erro="bkp-abrir"></p>';
        UI.confirmar('Backup criptografado', 'Digite a senha que foi definida quando o backup foi baixado.', function () {
            return A.Seguranca.decifrar(envelope, $('bkp-abrir').value).then(function (texto) {
                var b;
                try { b = JSON.parse(texto); } catch (e) { UI.erroCampo('bkp-abrir', 'Arquivo danificado.'); return false; }
                setTimeout(function () { restaurarDe(b, arquivo); }, 350);
            }, function (e) { UI.erroCampo('bkp-abrir', e.message); return false; });
        }, { rotulo: 'Abrir backup', estilo: 'normal', htmlExtra: html });
        setTimeout(function () { var c = $('bkp-abrir'); if (c) c.focus(); }, 60);
    }

    /** Valida o backup já aberto, pede confirmação e substitui os dados atuais. */
    function restaurarDe(b, arquivo) {
        {
            var erro = validarBackup(b);
            if (erro) { UI.toast(erro, 'erro'); return; }
            var resumo = b.historico.length + ' saídas, ' + b.patio.length + ' veículos no pátio e ' + b.usuarios.length + ' usuário(s), gerado em ' + D.dataHora(b.geradoEm) + '.';
            UI.confirmar('Restaurar backup?', 'Todos os dados atuais deste navegador serão substituídos pelo backup: ' + resumo + ' Se o seu usuário não existir no backup, você será desconectado.', function () {
                if (!A.Sessao.exigir('config.backup')) return;
                var eu = A.Sessao.usuarioAtual();
                var K = A.Dados.CHAVES;
                // no servidor os usuários (e senhas) continuam os do servidor
                if (!A.Servidor.ativo) A.Dados.salvar(K.usuarios, b.usuarios);
                A.Dados.salvar(K.patio, b.patio);
                A.Dados.salvar(K.historico, b.historico);
                A.Dados.salvar(K.config, b.config || {});
                if (b.senhaFaturamento) A.Dados.salvar(K.senhaFaturamento, b.senhaFaturamento);
                A.Dados.salvar(K.auditoria, b.auditoria);
                if (b.ancora) A.Dados.salvar(K.ancora, b.ancora); else { try { localStorage.removeItem(K.ancora); } catch (e) { /* nada */ } }
                // backups antigos não têm estes campos: o que existe no navegador é mantido
                Object.keys(CHAVES_ORCAMENTOS).forEach(function (campo) { if (b[campo]) A.Dados.salvar(CHAVES_ORCAMENTOS[campo], b[campo]); });
                window.dispatchEvent(new Event('dados-restaurados'));
                A.Auditoria.registrar('BACKUP_RESTAURADO', { arquivo: arquivo.name, historico: b.historico.length, patio: b.patio.length }, eu);
                UI.toast('Backup restaurado.');
                A.App.atualizarEstado();
                if (b.catalogo && window.CatalogoBackup) {
                    window.CatalogoBackup.importar(b.catalogo).then(function () { setTimeout(function () { window.location.reload(); }, 1200); });
                }
            }, { rotulo: 'Restaurar' });
        }
    }

    A.Telas = A.Telas || {};
    A.Telas.config = {
        titulo: 'Configurações',
        subtitulo: 'Preços, vagas e backup',
        permissao: 'config.alterar',

        /** Preenche os formulários com a configuração gravada. */
        renderizar: function () {
            var c = A.Dados.config();
            $('cfg-minimo').value = c.valorMinimo;
            $('cfg-adicional').value = c.valorHoraAdicional;
            $('cfg-tolerancia').value = c.toleranciaMin;
            $('cfg-vagas').value = c.vagas;
            UI.erroForm('cfg-erro', '');
            A.Telas.faturamento.prepararSenha().then(function (senha) {
                $('cfg-fat-status').textContent = senha
                    ? 'Senha configurada neste navegador. Para trocá-la, defina e confirme uma nova senha.'
                    : 'Nenhuma senha configurada. Defina uma senha de pelo menos ' + A.Seguranca.MIN_SENHA + ' caracteres, com letras e números, abaixo.';
            }).catch(function (erro) {
                $('cfg-fat-status').textContent = erro.message || 'Não foi possível verificar a senha do faturamento.';
            });
            simular();
            mostrarUltimoBackup();
        },

        /** Liga os formulários de preços e vagas e os botões de backup. */
        iniciar: function () {
            $('form-config').addEventListener('submit', salvarPrecos);
            $('form-vagas').addEventListener('submit', salvarVagas);
            $('form-fat-config').addEventListener('submit', salvarSenhaFaturamento);
            ['cfg-minimo', 'cfg-adicional', 'cfg-tolerancia'].forEach(function (id) { $(id).addEventListener('input', simular); });
            $('btn-cfg-padrao').addEventListener('click', function () {
                $('cfg-minimo').value = R.CONFIG_PADRAO.valorMinimo;
                $('cfg-adicional').value = R.CONFIG_PADRAO.valorHoraAdicional;
                $('cfg-tolerancia').value = R.CONFIG_PADRAO.toleranciaMin;
                simular();
            });
            $('btn-backup-exportar').addEventListener('click', exportarBackup);
            $('backup-arquivo').addEventListener('change', function (e) {
                importarBackup(e.target.files[0]);
                e.target.value = ''; // permite escolher o mesmo arquivo de novo
            });
        }
    };
})(window);
