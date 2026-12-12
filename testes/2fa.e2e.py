"""Verificação em duas etapas do administrador. Rodar na pasta do site: python testes/2fa.e2e.py"""
import base64, hashlib, hmac, os, pathlib, socket, struct, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright

RAIZ = pathlib.Path(__file__).resolve().parent.parent
DADOS = pathlib.Path(tempfile.mkdtemp())
with socket.socket() as s:
    s.bind(('127.0.0.1', 0)); PORTA = s.getsockname()[1]
srv = subprocess.Popen(['php', '-S', f'127.0.0.1:{PORTA}', '-t', str(RAIZ)], env={**os.environ, 'CHAVEIRO_DADOS': str(DADOS)}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
falhas = []

def checar(nome, ok, extra=''):
    print(('OK    ' if ok else 'FALHA ') + nome + ('' if ok else f'  {extra}'))
    if not ok: falhas.append(nome)

def totp(segredo, passo=0):
    chave = base64.b32decode(segredo)
    h = hmac.new(chave, struct.pack('>Q', int(time.time()) // 30 + passo), hashlib.sha1).digest()
    i = h[-1] & 15
    return f'{(struct.unpack(">I", h[i:i + 4])[0] & 0x7fffffff) % 1000000:06d}'

def api(p, acao, corpo=None):
    return p.evaluate('''async ([a, c]) => { const r = await fetch('../api/painel.php?acao=' + a, c === null ? {} : { method: 'POST', headers: {'X-Chaveiro': '1'}, body: JSON.stringify(c) });
        return { status: r.status, ...(await r.json()) }; }''', [acao, corpo])

try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(); erros = []
        def abrir():
            p = b.new_context(viewport={'width': 1280, 'height': 900}).new_page(); p.on('pageerror', lambda e: erros.append(str(e)))
            p.goto(f'http://127.0.0.1:{PORTA}/admin/index.html'); p.wait_for_timeout(1500); return p
        def entrar(p, senha):
            p.fill('#login-usuario', 'admin'); p.fill('#login-senha', senha); p.click('#form-login button[type=submit]'); p.wait_for_timeout(1500)
        def codigo_no_login(p, codigo):
            p.fill('#login-codigo', codigo); p.click('#form-login button[type=submit]'); p.wait_for_timeout(1500)

        a = abrir()
        entrar(a, (DADOS / 'codigo-instalacao.txt').read_text().strip())
        senha = 'Senha#Dono2026'
        a.fill('#troca-senha', senha); a.fill('#troca-senha2', senha); a.click('#form-troca button[type=submit]'); a.wait_for_timeout(2000)

        a.click('.menu-item[data-tela=config]'); a.wait_for_timeout(800)
        checar('configurações mostram a verificação em duas etapas', a.is_visible('#totp-senha'))
        a.fill('#totp-senha', 'errada'); a.click('#totp-iniciar'); a.wait_for_timeout(800)
        checar('não começa sem a senha certa', not a.is_visible('#totp-codigo'))
        a.fill('#totp-senha', senha); a.click('#totp-iniciar'); a.wait_for_timeout(800)
        segredo = a.inner_text('#totp-segredo').replace(' ', '')
        checar('mostra QR e chave', a.is_visible('#totp-caixa img') and len(segredo) == 32, segredo and len(segredo))
        a.fill('#totp-codigo', '000000' if totp(segredo) != '000000' else '111111'); a.click('#totp-ativar'); a.wait_for_timeout(800)
        checar('código errado não ativa', api(a, '2fa')['ativo'] is False)
        a.fill('#totp-codigo', totp(segredo, -1)); a.click('#totp-ativar'); a.wait_for_timeout(1000)
        checar('código certo ativa', api(a, '2fa')['ativo'] is True)
        reservas = a.inner_text('#totp-reservas').split()
        checar('mostra 8 códigos reserva', len(reservas) == 8, reservas)

        o = abrir(); entrar(o, senha)
        checar('só a senha não entra', o.is_visible('#login-codigo') and not o.is_visible('#btn-sair'))
        usado = totp(segredo)
        codigo_no_login(o, usado)
        checar('senha e código entram', o.is_visible('#btn-sair'))
        o2 = abrir(); entrar(o2, senha); codigo_no_login(o2, usado)
        checar('o mesmo código não vale duas vezes', not o2.is_visible('#btn-sair'))
        codigo_no_login(o2, reservas[0])
        if not o2.is_visible('#btn-sair'): entrar(o2, senha); codigo_no_login(o2, reservas[0])
        checar('código reserva entra', o2.is_visible('#btn-sair'))
        o3 = abrir(); entrar(o3, senha); codigo_no_login(o3, reservas[0])
        checar('código reserva só vale uma vez', not o3.is_visible('#btn-sair'))
        checar('com 2FA ativo não dá para gerar outra chave', api(o2, '2fa', {'op': 'iniciar', 'senha': senha})['status'] == 409)
        checar('desativar exige código', api(o2, '2fa', {'op': 'desativar', 'senha': senha, 'codigo': ''})['status'] == 401)
        checar('desativar com senha e código reserva', api(o2, '2fa', {'op': 'desativar', 'senha': senha, 'codigo': reservas[1]})['status'] == 200)
        o4 = abrir(); entrar(o4, senha)
        checar('desativado entra só com a senha', o4.is_visible('#btn-sair'))

        # celular perdido: o código do arquivo da hospedagem também desliga a verificação
        api(o4, '2fa', {'op': 'iniciar', 'senha': senha}); s2 = api(o4, '2fa', {'op': 'iniciar', 'senha': senha})['segredo']
        api(o4, '2fa', {'op': 'ativar', 'codigo': totp(s2)})
        x = abrir(); api(x, 'esqueci', {})
        nova = 'Outra#Chave2027'
        api(x, 'redefinir', {'login': 'admin', 'codigo': (DADOS / 'codigo-recuperacao.txt').read_text().strip(), 'nova': nova})
        entrar(x, nova)
        checar('recuperação pela hospedagem libera o acesso', x.is_visible('#btn-sair'))
        checar('sem erros de script', not erros, erros)
finally:
    srv.kill()
sys.exit(1 if falhas else 0)
