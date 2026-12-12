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

def limite():
    s = Servidor()
    try:
        codigos = [s.api('estado')[0] for _ in range(700)]
        checar('M4 todas as rotas têm limite por minuto', codigos[:500] == [200] * 500 and 429 in codigos, (codigos.count(200), codigos.count(429)))
    finally:
        s.srv.kill()

def ip_real():
    def ip(remoto, cabecalho):
        return subprocess.run(['php', '-r', f'require "api/ip.php"; echo ip_real("{remoto}", "{cabecalho}");'], cwd=RAIZ, capture_output=True, text=True).stdout
    checar('M5 usa o IP do visitante quando o pedido vem do Cloudflare', ip('173.245.48.10', '189.10.20.30') == '189.10.20.30')
    checar('M5 faixa IPv6 do Cloudflare', ip('2606:4700::1', '2001:db8::5') == '2001:db8::5')
    checar('M5 ignora o cabeçalho de quem não é o Cloudflare', ip('200.1.2.3', '189.10.20.30') == '200.1.2.3')
    checar('M5 ignora cabeçalho que não é IP', ip('173.245.48.10', 'abc') == '173.245.48.10')

def alertas():
    caixa = pathlib.Path(tempfile.mkdtemp()) / 'emails.txt'
    s = Servidor(['-d', f'sendmail_path=tee -a {caixa}'])
    try:
        s.api('estado')
        (s.dados / 'email-alerta.txt').write_text('dono@exemplo.com\n')
        for _ in range(8): s.api('entrar', {'login': 'admin', 'senha': 'errada-123456'}, s.novo())
        time.sleep(1)
        texto = caixa.read_text() if caixa.exists() else ''
        checar('M6 avisa o dono por e-mail no bloqueio', 'dono@exemplo.com' in texto, texto[:200])
        checar('M6 não repete o mesmo aviso a cada tentativa', texto.count('dono@exemplo.com') == 1, texto.count('dono@exemplo.com'))
        checar('M6 aviso sem senha nem usuário', 'errada-123456' not in texto)
    finally:
        s.srv.kill()

def copia():
    s = Servidor()
    try:
        s.dono()
        s.api('entrar', {'login': 'admin', 'senha': 'Senha#Dono2026'}, s.novo())
        arqs = list((s.dados / 'backups').glob('painel-*.cifrado'))
        checar('M7 cópia do banco é feita no dia', len(arqs) == 1, arqs)
        if not arqs: return
        checar('M7 cópia é cifrada', b'SQLite format' not in arqs[0].read_bytes() and b'Administrador' not in arqs[0].read_bytes())
        saida = s.dados / 'restaurado.sqlite'
        subprocess.run(['php', 'ferramentas/restaurar-backup.php', str(arqs[0]), str(s.dados / 'chave-backup.bin'), str(saida)], cwd=RAIZ, capture_output=True)
        logins = [l for (l,) in sqlite3.connect(saida).execute('SELECT login FROM usuarios')] if saida.exists() else []
        checar('M7 restauração devolve os dados', logins == ['admin'], logins)
    finally:
        s.srv.kill()

senhas(); tempo(); limite(); ip_real(); alertas(); copia()
sys.exit(1 if falhas else 0)
