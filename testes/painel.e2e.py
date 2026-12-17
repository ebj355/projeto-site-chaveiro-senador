"""Testes do painel. Rodar na pasta do site: pip install playwright && python testes/painel.e2e.py"""
import json, pathlib, socket, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright

RAIZ = pathlib.Path(__file__).resolve().parent.parent
with socket.socket() as s:
    s.bind(('127.0.0.1', 0)); PORTA = s.getsockname()[1]
srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORTA), '--bind', '127.0.0.1', '--directory', str(RAIZ)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = f'http://127.0.0.1:{PORTA}/admin/index.html'
NOVA = 'Teste#Forte2026'
falhas = []

def checar(nome, ok, extra=''):
    print(('OK    ' if ok else 'FALHA ') + nome + ('' if ok else f'  {extra}'))
    if not ok: falhas.append(nome)

def guardado(p, chave):
    return p.evaluate('k => JSON.parse(localStorage.getItem(k))', chave)

def entrar(p, senha):
    p.fill('#login-usuario', 'admin'); p.fill('#login-senha', senha); p.click('#form-login button[type=submit]')
    p.wait_for_timeout(1200)

def troca_visivel(p):
    return p.is_visible('#troca-senha')

def novo_cliente(p, nome):
    p.evaluate("n => { document.getElementById('cliente-nome').value = n; document.getElementById('form-cliente').requestSubmit(); }", nome)
    p.wait_for_timeout(200)

try:
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        ctx = b.new_context(timezone_id='America/Sao_Paulo', accept_downloads=True)
        erros = []
        p = ctx.new_page(); p.on('pageerror', lambda e: erros.append(str(e)))
        p.goto(URL); p.wait_for_timeout(1500)

        entrar(p, 'admin')
        checar('instalação nova não aceita admin/admin', p.is_visible('#login-usuario'))
        entrar(p, 'Primeira#Senha1')
        checar('primeiro acesso cria a senha digitada', p.is_visible('#btn-sair'))

        p.evaluate("async () => { const u = JSON.parse(localStorage.adm_usuarios); u[0].senha = await Admin.Seguranca.hashSenha('admin'); localStorage.adm_usuarios = JSON.stringify(u); }")
        p.evaluate("() => { const u = JSON.parse(localStorage.adm_usuarios); u[0].trocarSenha = false; u[0].senhaPadrao = true; delete u[0].primeiroAcesso; localStorage.adm_usuarios = JSON.stringify(u); sessionStorage.clear(); }")
        p.reload(); p.wait_for_timeout(1000); entrar(p, 'admin')
        checar('admin/admin exige troca de senha (instalação antiga)', troca_visivel(p))
        if troca_visivel(p):
            p.fill('#troca-senha', NOVA); p.fill('#troca-senha2', NOVA); p.click('#form-troca button[type=submit]'); p.wait_for_timeout(1500)

        # duas abas
        p2 = ctx.new_page(); p2.goto(URL); p2.wait_for_timeout(1200)
        novo_cliente(p, 'Cliente Aba Um'); novo_cliente(p2, 'Cliente Aba Dois')
        nomes = [c['nome'] for c in guardado(p, 'chaveiro_clientes_v1') or []]
        checar('duas abas não apagam clientes', sorted(nomes) == ['Cliente Aba Dois', 'Cliente Aba Um'], nomes)
        p2.close()

        # total em centavos
        p.evaluate('''() => {
          const g = id => document.getElementById(id);
          g('btn-cliente-rapido').click(); g('orc-cliente-nome').value = 'Avulso';
          g('btn-orc-avancar').click(); g('btn-orc-avancar').click();
          for (let i = 0; i < 3; i++) g('btn-orc-extra').click();
          for (let i = 0; i < 3; i++) {
            const d = document.querySelectorAll('[data-extra-desc]')[i]; d.value = 'x'; d.dispatchEvent(new Event('input'));
            const v = document.querySelectorAll('[data-extra-valor]')[i]; v.value = '0,' + (i + 1) + '0'; v.dispatchEvent(new Event('input'));
          }
          g('btn-orc-salvar').click();
        }''')
        o = (guardado(p, 'chaveiro_orcamentos_v2') or [{}])[0]
        checar('total sem erro de casas decimais', o.get('total') == 0.6, o.get('total'))

        # data de criação no fuso local
        p.evaluate("() => { const o = JSON.parse(localStorage.chaveiro_orcamentos_v2); o[0].criadoEm = '2026-12-13T01:30:00.000Z'; localStorage.chaveiro_orcamentos_v2 = JSON.stringify(o); }")
        p.reload(); p.wait_for_timeout(1500)
        txt = p.evaluate("() => document.getElementById('lista-orcamentos').textContent")
        checar('data do orçamento no horário local', '12/12/2026 · válido' in txt, txt[:120])

        # backup completo
        p.goto(URL + '#catalogo'); p.wait_for_timeout(2500)
        IDB = """([op, v]) => new Promise(ok => { const r = indexedDB.open('chaveiro-catalogo', 1);
          r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'), s = t.objectStore('kv'); let out = null;
            if (op === 'marcar') { const q = s.get('dados'); q.onsuccess = () => { const d = q.result; d.S.CONFIG.nomeLoja = v; s.put(d, 'dados'); }; }
            if (op === 'limpar') s.clear();
            if (op === 'ler') { const q = s.get('dados'); q.onsuccess = () => out = q.result ? q.result.S.CONFIG.nomeLoja : null; }
            t.oncomplete = () => { r.result.close(); ok(out); }; }; })"""
        p.evaluate(IDB, ['marcar', 'Loja Teste'])
        p.evaluate("() => { localStorage.chaveiro_favoritos_v1 = JSON.stringify({clientes:['a'], produtos:[]}); }")
        with p.expect_download() as d:
            p.evaluate("() => document.getElementById('btn-backup-exportar').click()")
            p.get_by_role('button', name='Baixar backup', exact=True).click()  # janela da senha do arquivo (opcional)
        arq = pathlib.Path(tempfile.mkdtemp()) / 'b.json'; d.value.save_as(arq)
        bk = json.loads(arq.read_text(encoding='utf-8'))
        checar('backup inclui clientes', len(bk.get('clientes') or []) == 2)
        checar('backup inclui orçamentos', len(bk.get('orcamentos') or []) == 1)
        checar('backup inclui favoritos', (bk.get('favoritos') or {}).get('clientes') == ['a'])
        checar('backup inclui catálogo', ((((bk.get('catalogo') or {}).get('dados') or {}).get('S') or {}).get('CONFIG') or {}).get('nomeLoja') == 'Loja Teste')

        p.evaluate("() => ['chaveiro_clientes_v1','chaveiro_orcamentos_v2','chaveiro_favoritos_v1'].forEach(k => localStorage.removeItem(k))")
        p.evaluate(IDB, ['limpar', None])
        def restaurar(caminho):
            p.set_input_files('#backup-arquivo', str(caminho)); p.wait_for_timeout(800)
            botao = p.get_by_role('button', name='Restaurar', exact=True)
            if botao.count() and botao.first.is_visible(): botao.first.click(); p.wait_for_timeout(2500)
        restaurar(arq)
        checar('restaurar devolve clientes', len(guardado(p, 'chaveiro_clientes_v1') or []) == 2)
        checar('restaurar devolve orçamentos', len(guardado(p, 'chaveiro_orcamentos_v2') or []) == 1)
        cat = p.evaluate(IDB, ['ler', None])
        checar('restaurar devolve catálogo', cat == 'Loja Teste', cat)

        ruim = dict(bk, patio=[None]); arq2 = arq.with_name('ruim.json'); arq2.write_text(json.dumps(ruim), encoding='utf-8')
        antes = guardado(p, 'est_patio'); restaurar(arq2)
        checar('backup com registro inválido é recusado', guardado(p, 'est_patio') == antes)
        checar('sem erros de JavaScript', not erros, erros[:3])
        b.close()
finally:
    srv.kill()
sys.exit(1 if falhas else 0)
