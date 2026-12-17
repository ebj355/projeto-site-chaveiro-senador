"""Testes do modo servidor (PHP). Rodar na pasta do site: python testes/servidor.e2e.py"""
import json, os, pathlib, socket, subprocess, sys, tempfile, time, urllib.request
from playwright.sync_api import sync_playwright

RAIZ = pathlib.Path(__file__).resolve().parent.parent
DADOS = pathlib.Path(tempfile.mkdtemp())
with socket.socket() as s:
    s.bind(('127.0.0.1', 0)); PORTA = s.getsockname()[1]
srv = subprocess.Popen(['php', '-S', f'127.0.0.1:{PORTA}', '-t', str(RAIZ)], env={**os.environ, 'CHAVEIRO_DADOS': str(DADOS)}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
BASE = f'http://127.0.0.1:{PORTA}'
falhas = []

def checar(nome, ok, extra=''):
    print(('OK    ' if ok else 'FALHA ') + nome + ('' if ok else f'  {extra}'))
    if not ok: falhas.append(nome)

def api(p, acao, corpo=None, cabecalho=True):
    return p.evaluate('''async ([a, c, h]) => { const r = await fetch('../api/painel.php?acao=' + a, c === null ? {} : { method: 'POST', headers: h ? {'X-Chaveiro': '1'} : {}, body: JSON.stringify(c) });
        return { status: r.status, ...(await r.json()) }; }''', [acao, corpo, cabecalho])

def entrar(p, login, senha):
    p.fill('#login-usuario', login); p.fill('#login-senha', senha); p.click('#form-login button[type=submit]'); p.wait_for_timeout(1500)

def trocar(p, senha):
    p.fill('#troca-senha', senha); p.fill('#troca-senha2', senha); p.click('#form-troca button[type=submit]'); p.wait_for_timeout(2000)

def cliente(p, nome):
    p.evaluate("n => { document.getElementById('cliente-nome').value = n; document.getElementById('form-cliente').requestSubmit(); }", nome); p.wait_for_timeout(800)

try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(); erros = []
        def abrir():
            p = b.new_context().new_page(); p.on('pageerror', lambda e: erros.append(str(e))); p.goto(BASE + '/admin/index.html'); p.wait_for_timeout(1500); return p
        a = abrir()
        checar('dados sem login são negados', api(a, 'dados')['status'] == 401)
        checar('lista de usuários sem login é negada', api(a, 'usuarios')['status'] == 401)
        entrar(a, 'admin', 'admin')
        checar('admin/admin não entra no servidor', a.is_visible('#login-usuario'))
        codigo = (DADOS / 'codigo-instalacao.txt').read_text().strip()
        entrar(a, 'admin', codigo)
        checar('código de instalação pede senha nova', a.is_visible('#troca-senha'))
        checar('código é apagado após o uso', not (DADOS / 'codigo-instalacao.txt').exists())
        checar('sem trocar a senha não lê dados', api(a, 'dados')['status'] == 403)
        trocar(a, 'Senha#Dono2026')
        checar('dono entra no painel', a.is_visible('#btn-sair'))

        cliente(a, 'Cliente do Servidor')
        a2 = abrir(); entrar(a2, 'admin', 'Senha#Dono2026')
        nomes = a2.evaluate("() => JSON.parse(localStorage.chaveiro_clientes_v1 || '[]').map(c => c.nome)")
        checar('cliente aparece em outro computador', nomes == ['Cliente do Servidor'], nomes)

        a.evaluate('''() => { const g = i => document.getElementById(i); g('usu-nome').value = 'Funcionario Um'; g('usu-login').value = 'func'; g('usu-senha').value = 'Provisoria#123';
            g('usu-perfil').value = 'operador'; g('usu-trocar').checked = false; g('form-usuario').requestSubmit(); }'''); a.wait_for_timeout(2000)
        o = abrir(); entrar(o, 'func', 'Provisoria#123')
        checar('funcionário criado consegue entrar', o.is_visible('#btn-sair'))
        checar('funcionário não altera usuários', api(o, 'usuarios', {'usuarios': []})['status'] == 403)
        checar('funcionário não altera preços', api(o, 'dados', {'chave': 'est_config', 'valor': '{}', 'versao': 0})['status'] == 403)
        for chave in ['adm_auditoria', 'adm_auditoria_ancora']:
            checar('funcionário não reescreve ' + chave, api(o, 'dados', {'chave': chave, 'valor': '[]', 'versao': 0})['status'] == 403)
        checar('funcionário não recebe a auditoria', 'adm_auditoria' not in api(o, 'dados')['dados'])
        r = api(o, 'usuarios'); checar('nenhuma senha é enviada ao navegador', 'senha' not in json.dumps(r).lower().replace('trocarsenha', ''), r)
        checar('pedido de outro site é recusado', api(o, 'sair', {}, cabecalho=False)['status'] == 403)
        cliente(o, 'Cliente do Funcionario')
        d = api(a, 'dados')['dados']
        checar('funcionário grava cliente no servidor', 'Cliente do Funcionario' in d['chaveiro_clientes_v1']['valor'])
        checar('gravação desatualizada é recusada', api(a, 'dados', {'chave': 'chaveiro_clientes_v1', 'valor': '[]', 'versao': 0})['status'] == 409)
        import datetime as dt
        def gravar(p, chave, lista):
            atual = api(p, 'dados')['dados'].get(chave, {'versao': 0})
            return api(p, 'dados', {'chave': chave, 'valor': json.dumps(lista), 'versao': atual['versao']})['status']
        agora = dt.datetime.now(dt.timezone.utc)
        iso = lambda d: d.strftime('%Y-%m-%dT%H:%M:%S.000Z')
        carro = {'id': 'v1abc', 'nome': 'Fulano', 'placa': 'ABC1D23', 'entrada': iso(agora - dt.timedelta(minutes=90)), 'modelo': '', 'chave': '', 'registradoPor': 'Funcionario Um'}
        saida = {**carro, 'saida': iso(agora), 'minutos': 90, 'valor': 7, 'pagamento': 'Pix', 'recebidoPor': 'Funcionario Um',
                 'tabela': {'valorMinimo': 5, 'valorHoraAdicional': 2, 'toleranciaMin': 0}}
        checar('operador registra entrada', gravar(o, 'est_patio', [carro]) == 200)
        checar('envio repetido do mesmo veículo é recusado', gravar(o, 'est_patio', [carro, {**carro, 'id': 'v2rep'}]) == 403)
        checar('operador não altera veículo do pátio', gravar(o, 'est_patio', [{**carro, 'placa': 'XXX0000'}]) == 403)
        checar('operador não tira veículo sem registrar saída', gravar(o, 'est_patio', []) == 403)
        checar('servidor recusa valor menor que a tabela', gravar(o, 'est_historico', [{**saida, 'valor': 0.01}]) == 422)
        checar('servidor recusa saída sem entrada no pátio', gravar(o, 'est_historico', [{**saida, 'id': 'inventado'}]) == 422)
        checar('servidor recusa hora de saída antiga', gravar(o, 'est_historico', [{**saida, 'saida': iso(agora - dt.timedelta(minutes=80)), 'minutos': 10, 'valor': 5.0}]) == 422)
        checar('servidor recusa campo desconhecido', gravar(o, 'est_historico', [{**saida, 'perfil': 'admin'}]) == 422)
        checar('operador registra saída', gravar(o, 'est_historico', [saida]) == 200)
        checar('e então libera a vaga', gravar(o, 'est_patio', []) == 200)
        checar('operador não altera o histórico', gravar(o, 'est_historico', [{**saida, 'valor': 1}]) == 403)
        gravar(o, 'est_historico', [])  # o servidor devolve o que faltar
        checar('operador não apaga o histórico', saida['id'] in api(a, 'dados')['dados']['est_historico']['valor'])
        v = api(o, 'dados')['dados']['chaveiro_clientes_v1']
        lista = json.loads(v['valor'])
        checar('operador não apaga vários clientes de uma vez', len(lista) >= 2 and gravar(o, 'chaveiro_clientes_v1', []) == 403)
        checar('operador apaga um cliente', gravar(o, 'chaveiro_clientes_v1', lista[1:]) == 200)
        r = api(o, 'dados', {'chave': 'chaveiro_orcamentos_v2', 'valor': 'null', 'versao': 0})
        checar('operador não zera uma lista', r['status'] == 403, r)
        orc = {'id': 'o1', 'numero': 1, 'produtos': [{'descricao': 'Chave', 'qtd': 2, 'valor': 15.5}], 'extras': [], 'total': 31}
        checar('total errado de orçamento é recusado', gravar(o, 'chaveiro_orcamentos_v2', [{**orc, 'total': 1}]) == 422)
        checar('quantidade negativa é recusada', gravar(o, 'chaveiro_orcamentos_v2', [{**orc, 'produtos': [{'descricao': 'x', 'qtd': -2, 'valor': 15.5}], 'total': -31}]) == 422)
        checar('orçamento correto é aceito', gravar(o, 'chaveiro_orcamentos_v2', [orc]) == 200)
        o.reload(); o.wait_for_timeout(2000)
        o.evaluate("() => { document.querySelector('[data-tela=patio]').click(); const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); document.getElementById('ent-hora').value = d.toISOString().slice(0, 16); document.getElementById('ent-placa').value = 'UIX1A23'; document.getElementById('form-entrada').requestSubmit(); }"); o.wait_for_timeout(1500)
        o.evaluate("() => { const v = JSON.parse(localStorage.getItem('est_patio')).find(x => x.placa === 'UIX1A23'); document.querySelector(`[data-saida=\"${v.id}\"]`).click(); }"); o.wait_for_timeout(500)
        o.evaluate("() => document.getElementById('btn-confirmar-saida').click()"); o.wait_for_timeout(2500)
        o.reload(); o.wait_for_timeout(2000)
        checar('auditoria não guarda a placa', o.evaluate("() => (localStorage.getItem('chaveiro.auditoria.v2') || '').includes('veiculo_saida') && !localStorage.getItem('chaveiro.auditoria.v2').includes('UIX1A23')"))
        checar('auditoria registra quem fez', o.evaluate("() => JSON.parse(localStorage.getItem('chaveiro.auditoria.v2')).every(r => r.usuario === 'func')"))
        checar('saída feita pela tela do operador é aceita pelo servidor', o.evaluate("() => localStorage.getItem('est_historico').includes('UIX1A23') && !localStorage.getItem('est_patio').includes('UIX1A23')"))
        checar('dono pode excluir do histórico', gravar(a, 'est_historico', []) == 200)

        a.evaluate("() => { const g = i => document.getElementById(i); g('conta-atual').value = 'Senha#Dono2026'; g('conta-nova').value = 'Outra#Senha2026'; g('conta-nova2').value = 'Outra#Senha2026'; g('form-conta').requestSubmit(); }"); a.wait_for_timeout(2500)
        checar('trocar a senha encerra outras sessões', api(a2, 'dados')['status'] == 401)
        checar('sessão de quem trocou continua', api(a, 'dados')['status'] == 200)

        o.click('#btn-sair'); o.wait_for_timeout(1200)
        checar('sair apaga os dados do navegador', o.evaluate("() => localStorage.getItem('chaveiro_clientes_v1')") is None)
        x = abrir()
        st = [api(x, 'entrar', {'login': 'func', 'senha': 'errada123'})['status'] for _ in range(6)]
        checar('bloqueia após 5 senhas erradas', st == [401] * 5 + [429], st)
        d = api(a, 'seguranca')
        acoes = [l['acao'] for l in d['registro']]
        checar('registro mostra IP e senha errada', 'LOGIN_FALHA' in acoes and d['registro'][0]['ip'] == '127.0.0.1', acoes[:8])
        checar('histórico íntegro', d['integro'] is True)
        checar('dono não barra o próprio IP', api(a, 'seguranca', {'op': 'barrar', 'ip': '127.0.0.1'})['status'] == 422)
        a.evaluate("() => location.hash = '#auditoria'"); a.wait_for_timeout(1500)
        checar('tela de auditoria mostra os acessos', a.is_visible('#seg-caixa table'))
        api(a, 'seguranca', {'op': 'somente', 'ligado': True}); api(a, 'seguranca', {'op': 'autorizar', 'ip': '10.0.0.1'})
        checar('restrição por IP mantém o dono', api(a, 'dados')['status'] == 200)
        import sqlite3
        db = sqlite3.connect(DADOS / 'painel.sqlite'); db.execute("DELETE FROM ips_autorizados WHERE ip='127.0.0.1'"); db.commit()
        checar('IP não autorizado é barrado', api(a, 'dados')['status'] == 403)
        (DADOS / 'liberar-acesso.txt').write_text('1')
        checar('saída de emergência libera', api(a, 'dados')['status'] == 200)
        for i in range(25): api(x, 'entrar', {'login': f'invasor{i}', 'senha': 'errada123'})
        checar('ataque barra o IP inteiro', api(x, 'entrar', {'login': 'admin', 'senha': 'Outra#Senha2026'})['status'] == 403)
        db.execute("UPDATE registro SET usuario='x' WHERE rowid=2"); db.commit()
        (DADOS / 'liberar-acesso.txt').write_text('1')
        checar('adulteração do histórico é detectada', api(a, 'seguranca')['integro'] is False)
        r = abrir()
        r.click('#btn-esqueci'); r.wait_for_timeout(1000)
        rec = (DADOS / 'codigo-recuperacao.txt').read_text().strip()
        ruim = api(r, 'redefinir', {'login': 'admin', 'codigo': '000000000000', 'nova': 'Nova#Senha2027'})
        checar('código errado é recusado', ruim['status'] == 401)
        checar('funcionário não redefine pelo arquivo', api(r, 'redefinir', {'login': 'func', 'codigo': rec, 'nova': 'Nova#Senha2027'})['status'] == 401)
        r.fill('#esq-usuario', 'admin'); r.fill('#esq-codigo', rec); r.fill('#esq-senha', 'Nova#Senha2027'); r.fill('#esq-senha2', 'Nova#Senha2027')
        r.click('#form-esqueci button[type=submit]'); r.wait_for_timeout(2000)
        entrar(r, 'admin', 'Nova#Senha2027')
        checar('senha redefinida entra', r.is_visible('#btn-sair'))
        checar('código de recuperação é apagado', not (DADOS / 'codigo-recuperacao.txt').exists())
        checar('redefinir encerra sessões antigas', api(a, 'dados')['status'] == 401)
        checar('sem erros de JavaScript', not erros, erros[:3])
        b.close()
finally:
    srv.kill()
sys.exit(1 if falhas else 0)
