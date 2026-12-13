const fs = require('fs'), vm = require('vm'), assert = require('assert');
const UP = '/mnt/user-data/uploads/', SA = '/home/claude/saida/admin/js/';
const { webcrypto } = require('crypto');

// ---- navegador simulado mínimo ----
const mem = {};
const localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const els = {};
function el(id) {
  return els[id] || (els[id] = {
    id, value: '', innerHTML: '', textContent: '', _cls: new Set(),
    classList: { add(c){ els[id]._cls.add(c); }, remove(c){ els[id]._cls.delete(c); }, toggle(c, f){ f ? els[id]._cls.add(c) : els[id]._cls.delete(c); }, contains(c){ return els[id]._cls.has(c); } },
    addEventListener(){}, setAttribute(){}, focus(){}
  });
}
const document = { getElementById: (id) => (id === 'aud-aviso-origem' ? (els[id] || null) : el(id)), querySelector: () => null, querySelectorAll: () => [], addEventListener(){}, createElement: () => { const e = { _cls:new Set(), children:[], classList:{ add(c){e._cls.add(c)}, remove(c){e._cls.delete(c)}, toggle(c,f){ f?e._cls.add(c):e._cls.delete(c)} }, setAttribute(){}, append(...x){e.children.push(...x)} }; return e; }, body: { classList: { add(){}, remove(){} }, style: {} } };
const win = { crypto: webcrypto, localStorage, document, TextEncoder, location: { hostname: 'localhost' }, addEventListener(){}, dispatchEvent(){} };
win.window = win;
vm.createContext(win);
const carregar = (f) => vm.runInContext(fs.readFileSync(f, 'utf8'), win, { filename: f });

carregar(UP + 'regras-estacionamento.js');
carregar(UP + 'seguranca.js');
carregar(SA + 'nucleo/auditoria.js');
carregar(UP + 'ui.js');
win.Admin.Sessao = { pode: () => true, exigir: () => true };
carregar(SA + 'telas/auditoria.js');

const Aud = win.Auditoria;
const esperaTudo = () => new Promise(r => setTimeout(r, 30));
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

(async () => {
  Aud.configurar({ usuarioAtual: () => 'admin' });

  // 1) todas as ações que o código do painel grava (levantadas com grep) têm rótulo em português
  const codigos = ['SISTEMA_INSTALADO','LOGIN_OK','LOGIN_FALHA','LOGIN_BLOQUEADO','LOGOUT','SESSAO_EXPIRADA','ACESSO_NEGADO','SENHA_ALTERADA','SENHA_REDEFINIDA',
    'USUARIO_CRIADO','USUARIO_REMOVIDO','USUARIO_ATIVADO','USUARIO_DESATIVADO','VEICULO_ENTRADA','VEICULO_SAIDA','VEICULO_EXCLUIDO','HISTORICO_EXCLUIDO',
    'CONFIG_ALTERADA','BACKUP_EXPORTADO','BACKUP_RESTAURADO','EXPORTACAO','AUDITORIA_VERIFICADA','FATURAMENTO_ABERTO','FATURAMENTO_EXPORTADO'];
  const gravadosDireto = ['login_sucesso','login_falha','login_bloqueado','auditoria_exportada','auditoria_verificada'];
  for (const c of codigos) await Aud.registrar(c, { alvo: 'maria' });
  for (const g of gravadosDireto) await Aud.registrar(g, 'x');
  const todos = JSON.parse(mem['chaveiro.auditoria.v2']);
  for (const r of todos) {
    ok(!/^[a-z]+_[a-z_]+$/.test(Aud.rotulo(r.acao)) && Aud.rotulo(r.acao) !== r.acao, 'rótulo cru: ' + r.acao);
    ok(/^[A-ZÀ-Ú]/.test(Aud.rotulo(r.acao)), 'rótulo deve começar com maiúscula: ' + r.acao);
  }
  // 2) filtro completo: toda ação gravada aparece no filtro
  const filtro = new Set(Aud.acoesParaFiltro().map(a => a.valor));
  for (const r of todos) ok(filtro.has(r.acao), 'ação fora do filtro: ' + r.acao);
  ok(!filtro.has('auditoria_export'), 'opção morta "Exportação limitada" removida');
  // 3) EXPORTACAO não é mais confundida com exportação da auditoria
  ok(todos.some(r => r.acao === 'dados_exportados'), 'EXPORTACAO -> dados_exportados');
  ok(Aud.rotulo('dados_exportados') === 'Dados exportados (CSV)');
  // 4) gravidades
  const g = a => Aud.gravidade(a);
  ok(g('login_bloqueado') === 'critico' && g('acesso_negado') === 'critico' && g('usuario_removido') === 'critico' && g('backup_restaurado') === 'critico');
  ok(g('usuario_ativado') === 'alerta' && g('usuario_desativado') === 'alerta' && g('login_falha') === 'alerta' && g('dados_exportados') === 'alerta');
  ok(g('login_sucesso') === 'info' && g('veiculo_entrada') === 'info' && g('desconhecida_xyz') === 'info');
  // 5) painel.js usa ACOES com o nome do código vindo de listar(): tudo precisa existir
  for (const l of Aud.listar()) ok(Aud.ACOES[l.acao] && Aud.ACOES[l.acao].rotulo, 'ACOES sem ' + l.acao);
  ok(Aud.ACOES.USUARIO_ATIVADO.rotulo === 'Usuário reativado' && Aud.ACOES.USUARIO_DESATIVADO.gravidade === 'alerta');
  // 6) registros antigos em MAIÚSCULAS e ação desconhecida
  ok(Aud.rotulo('FATURAMENTO_ABERTO') === 'Faturamento aberto', 'registro antigo em maiúsculas');
  ok(Aud.rotulo('foo_bar') === 'Foo bar' && Aud.rotulo('') === '—');
  const antes = JSON.parse(mem['chaveiro.auditoria.v2']);
  const ult = antes[antes.length - 1];
  // simula registro antigo em maiúsculas gravado pelo código anterior (cadeia correta)
  const reg = { criado_em: '2026-01-01 10:00:00', acao: 'FATURAMENTO_ABERTO', usuario: 'admin', detalhes: '{}', ip: '', hash_anterior: ult.hash };
  reg.hash = await Aud._sha256Hex(Aud._conteudo(reg)); reg.id = ult.id + 1;
  antes.push(reg); mem['chaveiro.auditoria.v2'] = JSON.stringify(antes);
  const f1 = await Aud.consultar({ acao: 'faturamento_aberto' });
  ok(f1.total >= 2, 'filtro minúsculo encontra registro antigo em maiúsculas (achou ' + f1.total + ')');
  // 7) cadeia continua íntegra e CSV usa rótulos
  const v = await Aud.verificar(); ok(v.ok, 'cadeia íntegra');
  const csv = await Aud.exportarCsv({});
  ok(csv.conteudo.includes('Tentativa de login falhou') && !csv.conteudo.includes('login_falha;'), 'CSV com rótulos');

  // 8) detalhes legíveis na tela
  win.Admin.Auditoria = Aud;
  const T = win.Admin.Telas.auditoria;
  await Aud.registrar('VEICULO_SAIDA', { registro: 'abc', valor: 1234.5, minutos: 95, pagamento: 'Pix' });
  await Aud.registrar('USUARIO_CRIADO', { alvo: 'maria', perfil: 'operador' });
  await Aud.registrar('CONFIG_ALTERADA', { antes: 'R$ 5,00', depois: 'R$ 6,00' });
  await Aud.registrar('LOGIN_FALHA', { login: '<img src=x onerror=alert(1)>', tentativa: 2 });
  await Aud.registrar('SENHA_ALTERADA', 'texto simples');
  T.renderizar(); await esperaTudo();
  const html = el('lista-auditoria').innerHTML;
  ok(html.includes('Valor: R$ 1.234,50') && html.includes('Duração: 1h 35min') && html.includes('Pagamento: Pix'), 'saída formatada');
  ok(html.includes('Usuário: maria · Perfil: Operador'), 'perfil traduzido');
  ok(html.includes('Antes: R$ 5,00 · Depois: R$ 6,00'), 'antes/depois');
  ok(!html.includes('{&quot;') && !html.includes('{"'), 'sem JSON cru na tela');
  ok(html.includes('texto simples'), 'detalhe em texto passa direto');
  ok(!html.includes('<img src=x'), 'XSS escapado'); ok(html.includes('&lt;img'), 'texto escapado');
  ok(/gravidade-critico/.test(html) || /gravidade-alerta/.test(html), 'etiquetas coloridas');
  ok(!/veiculo_saida|usuario_criado|senha_alterada|config_alterada/.test(html), 'nenhum nome cru visível');
  const sel = el('aud-acao').innerHTML;
  ok(sel.includes('<optgroup label="Usuários e senhas">') && sel.includes('Usuário reativado') && sel.includes('Backup restaurado'), 'filtro agrupado e completo');
  ok((sel.match(/<option /g) || []).length === Aud.acoesParaFiltro().length + 1, 'filtro: todas + cada ação');
  // 9) aviso de origem no modo servidor
  const ref = el('aud-integridade'); let inserido = null;
  ref.parentNode = { insertBefore(n) { inserido = n; els['aud-aviso-origem'] = n; } };
  T.renderizar(); await esperaTudo();
  ok(inserido === null, 'sem servidor: nenhum aviso é criado');
  win.Admin.Servidor = { ativo: true };
  T.renderizar(); await esperaTudo();
  ok(inserido && inserido.id === 'aud-aviso-origem' && !inserido._cls.has('hidden'), 'modo servidor: aviso criado e visível');
  ok(inserido.children[1].textContent.includes('Acessos ao servidor'), 'texto do aviso');
  win.Admin.Servidor.ativo = false; T.renderizar(); await esperaTudo();
  ok(inserido._cls.has('hidden'), 'volta a esconder fora do modo servidor');
  console.log('TUDO OK — ' + n + ' verificações passaram');
})().catch(e => { console.error('FALHOU:', e.message); process.exit(1); });
