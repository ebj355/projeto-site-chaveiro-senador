"""O link público do orçamento deixa de valer depois da validade. Rodar na pasta do site: python testes/orcamento-validade.e2e.py"""
import datetime as dt, json, os, pathlib, socket, sqlite3, subprocess, sys, tempfile, time, urllib.error, urllib.request

RAIZ = pathlib.Path(__file__).resolve().parent.parent
dados = pathlib.Path(tempfile.mkdtemp())
with socket.socket() as s:
    s.bind(('127.0.0.1', 0)); porta = s.getsockname()[1]
srv = subprocess.Popen(['php', '-S', f'127.0.0.1:{porta}', '-t', str(RAIZ)], env={**os.environ, 'CHAVEIRO_DADOS': str(dados)},
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def get(acao):
    try:
        with urllib.request.urlopen(f'http://127.0.0.1:{porta}/api/painel.php?acao={acao}', timeout=30) as r: return r.status
    except urllib.error.HTTPError as e: return e.code

falhas = 0
try:
    time.sleep(1)
    get('estado')  # cria o banco
    hoje = dt.date.today()
    dia = lambda n: (hoje + dt.timedelta(days=n)).isoformat()
    casos = [('dentro da validade', {'validade': dia(3)}, 200),
             ('vence hoje', {'validade': dia(0)}, 200),
             ('venceu há 10 dias', {'validade': dia(-10)}, 410),
             ('sem validade, recente', {'criadoEm': dia(-5)}, 200),
             ('sem validade, antigo', {'criadoEm': dia(-40)}, 410)]
    lista = [{'codigo': f'{i:032x}', 'numero': i, 'itens': [], **c} for i, (_, c, _) in enumerate(casos, 1)]
    banco = next(p for p in dados.iterdir() if p.suffix in ('.sqlite', '.db'))
    with sqlite3.connect(banco) as db:
        db.execute("DELETE FROM dados WHERE chave='chaveiro_orcamentos_v2'")
        colunas = [c[1] for c in db.execute('PRAGMA table_info(dados)')]
        valores = {'chave': 'chaveiro_orcamentos_v2', 'valor': json.dumps(lista), 'versao': 1, 'atualizado_em': hoje.isoformat(), 'atualizado_por': 'teste'}
        usadas = [c for c in colunas if c in valores]
        db.execute(f"INSERT INTO dados ({','.join(usadas)}) VALUES ({','.join('?' * len(usadas))})", [valores[c] for c in usadas])
    for i, (nome, _, esperado) in enumerate(casos, 1):
        st = get(f'orcamento-publico&c={i:032x}')
        falhas += st != esperado
        print(('OK    ' if st == esperado else 'FALHA ') + nome + ('' if st == esperado else f'  esperado {esperado}, veio {st}'))
finally:
    srv.kill()
sys.exit(1 if falhas else 0)
