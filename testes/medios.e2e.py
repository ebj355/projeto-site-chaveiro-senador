"""Itens médios da auditoria, no servidor. Rodar na pasta do site: python testes/medios.e2e.py"""
import base64, http.cookiejar, json, os, pathlib, socket, sqlite3, statistics, subprocess, sys, tempfile, time, urllib.error, urllib.request

RAIZ = pathlib.Path(__file__).resolve().parent.parent
falhas = []

def checar(nome, ok, extra=''):
    print(('OK    ' if ok else 'FALHA ') + nome + ('' if ok else f'  {extra}'))
    if not ok: falhas.append(nome)

class Servidor:
    def __init__(self, ini=()):
        self.dados = pathlib.Path(tempfile.mkdtemp())
        with socket.socket() as s:
            s.bind(('127.0.0.1', 0)); self.porta = s.getsockname()[1]
        self.srv = subprocess.Popen(['php', *ini, '-S', f'127.0.0.1:{self.porta}', '-t', str(RAIZ)], env={**os.environ, 'CHAVEIRO_DADOS': str(self.dados)},
                                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(1)
        self.web = self.novo()

    def novo(self):
        return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def api(self, acao, corpo=None, cliente=None, cab=None):
        req = urllib.request.Request(f'http://127.0.0.1:{self.porta}/api/painel.php?acao={acao}',
                                     None if corpo is None else json.dumps(corpo).encode(), {'X-Chaveiro': '1', **(cab or {})})
        try:
            with (cliente or self.web).open(req, timeout=30) as r: return r.status, json.load(r)
        except urllib.error.HTTPError as e: return e.code, json.load(e)

    def primeiro(self):
        self.api('estado')
        codigo = (self.dados / 'codigo-instalacao.txt').read_text().strip()
        self.api('entrar', {'login': 'admin', 'senha': codigo})
        return codigo

    def dono(self, senha='Senha#Dono2026'):
        codigo = self.primeiro()
        return self.api('minha-senha', {'atual': codigo, 'nova': senha})

def senhas():
    s = Servidor()
    try:
        codigo = s.primeiro()
        for fraca in ['Curta#12345', 'Chaveiro@2026', 'Password123456', 'Senha12345678', 'aaaaaaaa1111']:
            st, r = s.api('minha-senha', {'atual': codigo, 'nova': fraca})
            checar('M2 recusa senha fraca: ' + fraca, st == 422, (st, r))
        st, r = s.api('minha-senha', {'atual': codigo, 'nova': 'Senha#Dono2026'})
        checar('M2 aceita senha forte', st == 200, (st, r))
    finally:
        s.srv.kill()

def tempo():
    s = Servidor()
    try:
        s.dono()
        def medir(login):
            t = time.perf_counter(); s.api('entrar', {'login': login, 'senha': 'errada-123456'}, s.novo()); return time.perf_counter() - t
        medir('aquecer')
        existe, falso = [], []
        for i in range(4):
            existe.append(medir('admin')); falso.append(medir(f'ninguem{i}'))
        razao = statistics.median(falso) / statistics.median(existe)
        checar('M3 usuário inexistente responde no mesmo tempo', 0.75 < razao < 1.35, round(razao, 2))
    finally:
        s.srv.kill()

senhas(); tempo()
sys.exit(1 if falhas else 0)
