/* =====================================================================
   AUDITORIA ENCADEADA — Chaveiro Senador
   ---------------------------------------------------------------------
   Cada registro guarda o hash do anterior (SHA-256). Editar ou apagar um
   registro no meio da lista quebra a cadeia e Auditoria.verificar() acusa.

   PRONTO PARA O BANCO: o módulo não sabe onde os dados ficam. Ele fala
   com um "repositório":
     - criarRepositorioLocal()  -> localStorage (hoje)
     - criarRepositorioApi(...) -> servidor/MySQL (futuro)
   Para migrar, basta trocar uma linha:
       Auditoria.configurar({ repositorio: Auditoria.criarRepositorioApi({ url: '/api/auditoria.php' }) });
   No modo servidor quem calcula hash, data e IP é o PHP (o navegador
   manda só ação e detalhes) — o formato é o mesmo de
   api/painel.php.

   LIMITES HONESTOS (modo local):
     - quem controla o computador consegue refazer a cadeia inteira;
     - apagar os ÚLTIMOS registros não é detectável só pela cadeia;
     - não há IP (o navegador não sabe o próprio IP).
   Para fechar isso: modo servidor + HMAC com chave fora do banco.
   ===================================================================== */
(function (global) {
    'use strict';

    var GENESIS = new Array(65).join('0'); // 64 zeros
    var SEP = '\u001f'; // separador do conteúdo que entra no hash
    var CHAVE_LOCAL = 'chaveiro.auditoria.v2';
    var POR_PAGINA = 40;

    // FONTE ÚNICA das ações: [nome no código, nome gravado, texto na tela, gravidade, grupo do filtro].
    // Para criar uma ação nova, basta acrescentar UMA linha aqui: rótulo, cor da etiqueta,
    // filtro da tela Auditoria e Painel passam a conhecê-la.
    // Gravidade: info = rotina · alerta = merece atenção · critico = apaga dados, bloqueia ou nega acesso.
    var DEFINICOES = [
        ['LOGIN_OK', 'login_sucesso', 'Login realizado', 'info', 'Acesso e segurança'],
        ['LOGIN_FALHA', 'login_falha', 'Tentativa de login falhou', 'alerta', 'Acesso e segurança'],
        ['LOGIN_BLOQUEADO', 'login_bloqueado', 'Login bloqueado', 'critico', 'Acesso e segurança'],
        ['LOGOUT', 'logout', 'Logout', 'info', 'Acesso e segurança'],
        ['SESSAO_EXPIRADA', 'sessao_expirada', 'Sessão expirada', 'info', 'Acesso e segurança'],
        ['ACESSO_NEGADO', 'acesso_negado', 'Acesso negado', 'critico', 'Acesso e segurança'],
        ['SENHA_ALTERADA', 'senha_alterada', 'Senha alterada', 'alerta', 'Usuários e senhas'],
        ['SENHA_REDEFINIDA', 'senha_redefinida', 'Senha redefinida', 'alerta', 'Usuários e senhas'],
        ['USUARIO_CRIADO', 'usuario_criado', 'Usuário criado', 'alerta', 'Usuários e senhas'],
        ['USUARIO_ATIVADO', 'usuario_ativado', 'Usuário reativado', 'alerta', 'Usuários e senhas'],
        ['USUARIO_DESATIVADO', 'usuario_desativado', 'Usuário desativado', 'alerta', 'Usuários e senhas'],
        ['USUARIO_REMOVIDO', 'usuario_removido', 'Usuário removido', 'critico', 'Usuários e senhas'],
        ['VEICULO_ENTRADA', 'veiculo_entrada', 'Entrada de veículo', 'info', 'Pátio e histórico'],
        ['VEICULO_SAIDA', 'veiculo_saida', 'Saída e pagamento', 'info', 'Pátio e histórico'],
        ['VEICULO_EXCLUIDO', 'veiculo_excluido', 'Veículo excluído do pátio', 'critico', 'Pátio e histórico'],
        ['HISTORICO_EXCLUIDO', 'historico_excluido', 'Saída excluída do histórico', 'critico', 'Pátio e histórico'],
        ['CONFIG_ALTERADA', 'config_alterada', 'Configurações alteradas', 'alerta', 'Configurações e backup'],
        ['BACKUP_EXPORTADO', 'backup_exportado', 'Backup exportado', 'alerta', 'Configurações e backup'],
        ['BACKUP_RESTAURADO', 'backup_restaurado', 'Backup restaurado', 'critico', 'Configurações e backup'],
        ['EXPORTACAO', 'dados_exportados', 'Dados exportados (CSV)', 'alerta', 'Faturamento e exportações'],
        ['FATURAMENTO_ABERTO', 'faturamento_aberto', 'Faturamento aberto', 'info', 'Faturamento e exportações'],
        ['FATURAMENTO_EXPORTADO', 'faturamento_exportado', 'Faturamento exportado (CSV)', 'alerta', 'Faturamento e exportações'],
        ['AUDITORIA_EXPORTADA', 'auditoria_exportada', 'Auditoria exportada (CSV)', 'alerta', 'Auditoria e sistema'],
        ['AUDITORIA_VERIFICADA', 'auditoria_verificada', 'Integridade verificada', 'info', 'Auditoria e sistema'],
        ['SISTEMA_INSTALADO', 'sistema_instalado', 'Sistema instalado', 'info', 'Auditoria e sistema']
    ];

    var ROTULOS = {};      // nome gravado -> texto em português
    var GRAVIDADES = {};   // nome gravado -> info | alerta | critico
    var ACOES = {};        // nome no código -> { rotulo, gravidade } (usado pelo Painel)
    var PARA_GRAVADO = {}; // 'LOGIN_OK' -> 'login_sucesso'
    var PARA_CODIGO = {};  // 'login_sucesso' -> 'LOGIN_OK'
    DEFINICOES.forEach(function (d) {
        PARA_GRAVADO[d[0]] = d[1];
        PARA_CODIGO[d[1]] = d[0];
        ROTULOS[d[1]] = d[2];
        GRAVIDADES[d[1]] = d[3];
        ACOES[d[0]] = { rotulo: d[2], gravidade: d[3] };
    });

    /** Ação em minúsculas: registros antigos podem ter sido gravados em maiúsculas. */
    function chaveAcao(acao) {
        return String(acao == null ? '' : acao).toLowerCase();
    }

    /** "foo_bar" -> "Foo bar": nome cru nunca aparece na tela, mesmo para ação desconhecida. */
    function humanizar(acao) {
        var t = String(acao == null ? '' : acao).replace(/_/g, ' ').trim().toLowerCase();
        return t ? t.charAt(0).toUpperCase() + t.slice(1) : '—';
    }

    function rotulo(acao) {
        return ROTULOS[chaveAcao(acao)] || humanizar(acao);
    }

    function gravidade(acao) {
        return GRAVIDADES[chaveAcao(acao)] || 'info';
    }

    /** Opções do filtro da tela: [{valor, rotulo, grupo}] na ordem da tabela. */
    function acoesParaFiltro() {
        return DEFINICOES.map(function (d) { return { valor: d[1], rotulo: d[2], grupo: d[4] }; });
    }

    var ORDENACOES = {
        data_desc: ['criado_em', -1],
        data_asc: ['criado_em', 1],
        acao_asc: ['acao', 1],
        acao_desc: ['acao', -1],
        usuario_asc: ['usuario', 1],
        usuario_desc: ['usuario', -1],
    };

    var repo = null;
    var fonteUsuario = function () {
        return '';
    };

    /* ----------------------------------------------------- utilitários */
    function limpar(v, max) {
        // tira caracteres de controle (inclui o separador) e limita o tamanho
        return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, max);
    }

    function agoraUtc() {
        return new Date().toISOString().slice(0, 19).replace('T', ' '); // AAAA-MM-DD HH:MM:SS
    }

    function conteudo(r) {
        // ordem FIXA — o PHP monta exatamente a mesma string
        return [r.criado_em, r.acao, r.usuario, r.detalhes, r.ip, r.hash_anterior].join(SEP);
    }

    function sha256Hex(texto) {
        return global.crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)).then(function (buf) {
            return Array.prototype.map
                .call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); })
                .join('');
        });
    }

    /* ------------------------------------------- repositório: local */
    function criarRepositorioLocal(chave) {
        chave = chave || CHAVE_LOCAL;

        function ler() {
            var bruto = global.localStorage.getItem(chave);
            if (!bruto) return [];
            var a = JSON.parse(bruto); // se estiver corrompido, lança — e o registrar() avisa
            if (!Array.isArray(a)) throw new Error('log de auditoria corrompido');
            return a;
        }

        function filtrar(f) {
            f = f || {};
            var de = /^\d{4}-\d{2}-\d{2}$/.test(f.de || '') ? f.de + ' 00:00:00' : '';
            var ate = /^\d{4}-\d{2}-\d{2}$/.test(f.ate || '') ? f.ate + ' 23:59:59' : '';
            return ler().filter(function (r) {
                if (de && r.criado_em < de) return false;
                if (ate && r.criado_em > ate) return false;
                if (f.acao && chaveAcao(r.acao) !== chaveAcao(f.acao)) return false;
                if (f.usuario && r.usuario !== f.usuario) return false;
                return true;
            });
        }

        function ordenar(lista, ordem) {
            var o = ORDENACOES[ordem] || ORDENACOES.data_desc;
            return lista.slice().sort(function (a, b) {
                var x = a[o[0]], y = b[o[0]];
                if (x < y) return -o[1];
                if (x > y) return o[1];
                return (a.id - b.id) * o[1];
            });
        }

        return {
            servidor: false,
            ultimo: function () {
                var a = ler();
                return a.length ? a[a.length - 1] : null;
            },
            // grava só se o último hash ainda for o esperado (evita corrida entre abas)
            adicionar: function (reg) {
                var a = ler();
                var ult = a.length ? a[a.length - 1] : null;
                if ((ult ? ult.hash : GENESIS) !== reg.hash_anterior) return null;
                reg.id = ult ? ult.id + 1 : 1;
                a.push(reg);
                global.localStorage.setItem(chave, JSON.stringify(a));
                return reg;
            },
            todos: ler,
            usuarios: function () {
                var set = {};
                ler().forEach(function (r) { if (r.usuario) set[r.usuario] = 1; });
                return Object.keys(set).sort();
            },
            consultar: function (f) {
                f = f || {};
                var lista = ordenar(filtrar(f), f.ordenar);
                var porPagina = f.porPagina || POR_PAGINA;
                var total = lista.length;
                var paginas = Math.max(1, Math.ceil(total / porPagina));
                var pagina = Math.min(Math.max(1, parseInt(f.pagina, 10) || 1), paginas);
                return {
                    linhas: lista.slice((pagina - 1) * porPagina, pagina * porPagina),
                    total: total,
                    pagina: pagina,
                    paginas: paginas,
                };
            },
            todosFiltrados: function (f) {
                return ordenar(filtrar(f), (f || {}).ordenar);
            },
        };
    }

    /* -------------------------------------------- repositório: API */
    // Contrato esperado do endpoint (a ser criado em PHP):
    //   POST url            {acao, detalhes}          -> {ok:true}
    //   GET  url?...filtros                            -> {linhas,total,pagina,paginas}
    //   GET  url?verificar=1                           -> {ok,total,erro_em_id,motivo}
    function criarRepositorioApi(opcoes) {
        var url = opcoes.url;
        var csrf = opcoes.csrf || function () { return ''; };

        function chamar(metodo, caminho, corpo) {
            return global
                .fetch(url + (caminho || ''), {
                    method: metodo,
                    credentials: 'same-origin',
                    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf() },
                    body: corpo ? JSON.stringify(corpo) : undefined,
                })
                .then(function (r) {
                    if (!r.ok) throw new Error('Falha na API de auditoria (' + r.status + ')');
                    return r.json();
                });
        }

        function qs(f) {
            var p = new URLSearchParams();
            Object.keys(f || {}).forEach(function (k) { if (f[k]) p.set(k, f[k]); });
            var s = p.toString();
            return s ? '?' + s : '';
        }

        return {
            servidor: true,
            registrar: function (reg) { return chamar('POST', '', reg); },
            consultar: function (f) { return chamar('GET', qs(f)); },
            verificar: function () { return chamar('GET', '?verificar=1'); },
            exportarUrl: function (f) { return url + qs(Object.assign({ exportar: 'csv' }, f)); },
        };
    }

    /* ------------------------------------------------------ registrar */
    var fila = Promise.resolve(); // grava um por vez dentro da mesma aba

    function registrar(acao, detalhes, usuario) {
        if (!repo) configurar({});
        if (repo.servidor) {
            return repo.registrar({ acao: limpar(acao, 64), detalhes: limpar(detalhes, 500) });
        }
        var tarefa = fila.then(function () { return gravarLocal(acao, detalhes, usuario, 0); });
        fila = tarefa.catch(function () {}); // um erro não trava a fila
        return tarefa;
    }

    function gravarLocal(acao, detalhes, usuario, tentativa) {
        var ult = repo.ultimo();
        var reg = {
            criado_em: agoraUtc(),
            acao: limpar(acao, 64),
            usuario: limpar(usuario != null ? usuario : fonteUsuario(), 60),
            detalhes: limpar(detalhes, 500),
            ip: '',
            hash_anterior: ult ? ult.hash : GENESIS,
        };
        return sha256Hex(conteudo(reg)).then(function (h) {
            reg.hash = h;
            var gravado = repo.adicionar(reg);
            if (gravado) return gravado;
            if (tentativa >= 5) throw new Error('Não foi possível gravar na auditoria (conflito)');
            return gravarLocal(acao, detalhes, usuario, tentativa + 1); // outra aba gravou no meio
        });
    }

    /* ----------------------------------------------------- verificar */
    // Devolve {ok, total, erro_em_id, motivo}. No modo servidor, o PHP confere.
    function verificar() {
        if (!repo) configurar({});
        if (repo.servidor) return repo.verificar();
        var lista;
        try {
            lista = repo.todos();
        } catch (e) {
            return Promise.resolve({ ok: false, total: 0, erro_em_id: null, motivo: 'log ilegível ou corrompido' });
        }
        var esperado = GENESIS;
        var i = 0;
        function proximo() {
            if (i >= lista.length) return Promise.resolve({ ok: true, total: lista.length, erro_em_id: null, motivo: '' });
            var r = lista[i];
            if (r.hash_anterior !== esperado) {
                return Promise.resolve({ ok: false, total: lista.length, erro_em_id: r.id, motivo: 'cadeia quebrada (registro removido ou reordenado)' });
            }
            return sha256Hex(conteudo(r)).then(function (h) {
                if (h !== r.hash) return { ok: false, total: lista.length, erro_em_id: r.id, motivo: 'conteúdo alterado' };
                esperado = r.hash;
                i += 1;
                return proximo();
            });
        }
        return proximo();
    }

    /* ----------------------------------------------------------- CSV */
    function celulaCsv(v) {
        var s = String(v == null ? '' : v);
        if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // evita fórmula maliciosa no Excel
        return '"' + s.replace(/"/g, '""') + '"';
    }

    function formatarData(criadoEm) {
        var d = new Date(String(criadoEm).replace(' ', 'T') + 'Z');
        return isNaN(d) ? criadoEm : d.toLocaleString('pt-BR');
    }

    // Respeita os filtros atuais, limita abuso e registra a própria exportação.
    function exportarCsv(filtros) {
        if (!repo) configurar({});
        if (repo.servidor) return Promise.resolve({ url: repo.exportarUrl(filtros) }); // o PHP limita e registra
        if (global.Limitador && !global.Limitador.acaoSensivelPermitida('auditoria_export', 10, 600, 600)) {
            return Promise.reject(new Error('Muitas exportações em pouco tempo. Aguarde alguns minutos e tente de novo.'));
        }
        var linhas = repo.todosFiltrados(filtros);
        var saida = ['Data/Hora', 'Ação', 'Usuário', 'Detalhes', 'IP'].map(celulaCsv).join(';') + '\r\n';
        linhas.forEach(function (r) {
            saida +=
                [formatarData(r.criado_em), rotulo(r.acao), r.usuario, r.detalhes, r.ip].map(celulaCsv).join(';') + '\r\n';
        });
        return registrar('auditoria_exportada', linhas.length + ' linha(s)').then(function () {
            return {
                nome: 'auditoria-' + agoraUtc().replace(/[: ]/g, '-') + '.csv',
                conteudo: '\uFEFF' + saida, // BOM: o Excel abre os acentos certo
                linhas: linhas.length,
            };
        });
    }

    /* ------------------------------------------------------ configurar */
    function configurar(opcoes) {
        repo = opcoes.repositorio || repo || criarRepositorioLocal();
        if (typeof opcoes.usuarioAtual === 'function') fonteUsuario = opcoes.usuarioAtual;
    }

    global.Auditoria = {
        configurar: configurar,
        registrar: function (acao, detalhes, usuario) {
            acao = PARA_GRAVADO[acao] || acao;
            var textoDetalhes = typeof detalhes === 'object' && detalhes !== null
                ? JSON.stringify(detalhes)
                : String(detalhes == null ? '' : detalhes);
            var usuarioTexto = usuario && typeof usuario === 'object'
                ? (usuario.login || usuario.usuario || '')
                : (usuario || '');
            return registrar(acao, textoDetalhes, usuarioTexto || null); // sem nome explícito, vale quem está logado
        },
        verificar: verificar,
        listar: function () {
            if (!repo) configurar({});
            if (repo.servidor) return [];
            try {
                var linhas = repo.todos ? repo.todos() : [];
                return linhas.map(function (r) {
                    var detalhes = r.detalhes;
                    try {
                        if (typeof detalhes === 'string' && /^\s*\{/.test(detalhes)) detalhes = JSON.parse(detalhes);
                    } catch (e) { /* mantém texto */ }
                    return {
                        seq: r.id,
                        data: r.criado_em ? r.criado_em.replace(' ', 'T') + 'Z' : new Date().toISOString(),
                        usuario: r.usuario,
                        nome: '',
                        perfil: '',
                        acao: PARA_CODIGO[chaveAcao(r.acao)] || String(r.acao).toUpperCase(),
                        descricao: rotulo(r.acao),
                        detalhes: detalhes || {},
                        anterior: r.hash_anterior,
                        hash: r.hash
                    };
                });
            } catch (e) { return []; }
        },
        ancora: function () { return null; },
        LIMITE: 5000,
        ACOES: ACOES,
        consultar: function (f) { if (!repo) configurar({}); return Promise.resolve(repo.consultar(f)); },
        usuarios: function () { if (!repo) configurar({}); return repo.usuarios ? repo.usuarios() : []; },
        exportarCsv: exportarCsv,
        rotulo: rotulo,
        gravidade: gravidade,
        acoesParaFiltro: acoesParaFiltro,
        registrarRotulos: function (extra) {
            Object.keys(extra || {}).forEach(function (k) { ROTULOS[chaveAcao(k)] = extra[k]; });
        },
        formatarData: formatarData,
        criarRepositorioLocal: criarRepositorioLocal,
        criarRepositorioApi: criarRepositorioApi,
        GENESIS: GENESIS,
        _conteudo: conteudo,
        _sha256Hex: sha256Hex,
    };
    global.Admin = global.Admin || {};
    global.Admin.Auditoria = global.Auditoria;
})(typeof window !== 'undefined' ? window : globalThis);
