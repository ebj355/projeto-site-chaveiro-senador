"""Esqueci a senha (modo local). Rodar na pasta do site: python testes/senha.e2e.py"""
import pathlib, socket, subprocess, sys, time, re
from playwright.sync_api import sync_playwright

RAIZ = pathlib.Path(__file__).resolve().parent.parent
with socket.socket() as s:
    s.bind(('127.0.0.1', 0)); PORTA = s.getsockname()[1]
srv = subprocess.Popen([sys.executable, '-I', '-m', 'http.server', str(PORTA), '--bind', '127.0.0.1', '--directory', str(RAIZ)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
falhas = []

def checar(nome, ok):
    print(('OK    ' if ok else 'FALHA ') + nome)
    if not ok: falhas.append(nome)

def entrar(p, senha):
    p.fill('#login-usuario', 'admin'); p.fill('#login-senha', senha); p.click('#form-login button[type=submit]'); p.wait_for_timeout(2500)

def redefinir(p, codigo, nova):
    p.click('#btn-esqueci'); p.fill('#esq-usuario', 'admin'); p.fill('#esq-codigo', codigo)
    p.fill('#esq-senha', nova); p.fill('#esq-senha2', nova); p.click('#form-esqueci button[type=submit]'); p.wait_for_selector('#form-login:not(.hidden), #esq-erro:not(.hidden)', timeout=15000); p.wait_for_timeout(300)

try:
    with sync_playwright() as pw:
        p = pw.chromium.launch().new_page(); p.set_default_timeout(5000)
        erros = []; p.on('pageerror', lambda e: erros.append(str(e)))
        p.goto(f'http://127.0.0.1:{PORTA}/admin/index.html'); p.wait_for_timeout(1500)
        baixados = []
        p.on('download', lambda d: baixados.append(pathlib.Path(d.path()).read_text()))
        ultimo = lambda: re.search(r'[0-9A-Z]{4}(-[0-9A-Z]{4}){2}', baixados[-1]).group(0) if baixados else ''
        entrar(p, 'Primeira#Senha1')
        codigo = ultimo()
        checar('código de recuperação é baixado em arquivo', p.is_visible('#aviso-codigo') and codigo != '')
        checar('código não aparece na tela', codigo != '' and codigo not in p.inner_text('body'))
        checar('código não é guardado em texto puro', codigo.replace('-', '') not in p.evaluate('JSON.stringify(localStorage)'))
        p.click('#btn-codigo-ok'); p.click('#btn-sair'); p.wait_for_timeout(600)
        redefinir(p, 'AAAA-AAAA-AAAA', 'Outra#Senha22')
        checar('código errado não troca a senha', p.is_visible('#esq-codigo'))
        p.click('#btn-voltar')
        redefinir(p, codigo.lower(), 'Outra#Senha22')
        checar('código certo volta ao login', p.is_visible('#login-senha'))
        entrar(p, 'Primeira#Senha1'); checar('senha antiga não entra', p.is_visible('#login-senha'))
        entrar(p, 'Outra#Senha22'); checar('senha nova entra', p.is_visible('#btn-sair'))
        checar('código usado gera outro', p.is_visible('#aviso-codigo') and len(baixados) == 2 and ultimo() != codigo)
        checar('sem erros de script', not erros)
finally:
    srv.terminate()
sys.exit(1 if falhas else 0)
