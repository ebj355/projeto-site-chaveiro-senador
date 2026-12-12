"""Tentativas simultâneas não podem passar do limite. Rodar na pasta do site: python testes/corrida.e2e.py"""
import concurrent.futures as cf, http.cookiejar, json, os, pathlib, socket, subprocess, sys, tempfile, time, urllib.error, urllib.request

RAIZ = pathlib.Path(__file__).resolve().parent.parent
falhas = []

def checar(nome, ok, extra=''):
    print(('OK    ' if ok else 'FALHA ') + nome + ('' if ok else f'  {extra}'))
    if not ok: falhas.append(nome)

def rodada(teste):
    dados = pathlib.Path(tempfile.mkdtemp())
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0)); porta = s.getsockname()[1]
    srv = subprocess.Popen(['php', '-S', f'127.0.0.1:{porta}', '-t', str(RAIZ)], env={**os.environ, 'CHAVEIRO_DADOS': str(dados), 'PHP_CLI_SERVER_WORKERS': '12'},
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    time.sleep(1)
    web = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    def api(acao, corpo=None, cliente=None):
        req = urllib.request.Request(f'http://127.0.0.1:{porta}/api/painel.php?acao={acao}',
                                     None if corpo is None else json.dumps(corpo).encode(), {'X-Chaveiro': '1'})
        try:
            # sem cookie, como um atacante: com a mesma sessão o PHP enfileira os pedidos
            with (cliente or web).open(req, timeout=30) as r: return r.status
        except urllib.error.HTTPError as e: return e.code
    try:
        api('estado')
        teste(api, dados)
    finally:
        os.killpg(srv.pid, 9)

def paralelo(api, acao, corpo, n=40):
    with cf.ThreadPoolExecutor(n) as ex:
        return list(ex.map(lambda _: api(acao, corpo, urllib.request.build_opener()), range(n)))

def login(api, dados):
    st = paralelo(api, 'entrar', {'login': 'admin', 'senha': 'errada123'})
    checar('login: no máximo 5 senhas são conferidas', st.count(401) <= 5 and set(st) <= {401, 429}, sorted(st))

def recuperacao(api, dados):
    codigo = (dados / 'codigo-instalacao.txt').read_text().strip()
    api('entrar', {'login': 'admin', 'senha': codigo})
    api('esqueci', {})
    st = paralelo(api, 'redefinir', {'login': 'admin', 'codigo': '000000000000', 'nova': 'Nova#Senha2027'})
    checar('recuperação: no máximo 5 códigos são conferidos', st.count(401) <= 5 and set(st) <= {401, 429}, sorted(st))

rodada(login); rodada(recuperacao)
sys.exit(1 if falhas else 0)
