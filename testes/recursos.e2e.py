"""Catálogo, QR Code, orçamento público e câmera automática. Rodar na pasta do site."""
import os, pathlib, socket, subprocess, sys, tempfile, time, json
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright
RAIZ = pathlib.Path(__file__).resolve().parent.parent
DADOS = pathlib.Path(tempfile.mkdtemp()); TMP = pathlib.Path(tempfile.mkdtemp())
with socket.socket() as s: s.bind(('127.0.0.1', 0)); PORTA = s.getsockname()[1]
BASE = f'http://127.0.0.1:{PORTA}'
falhas = []
def checar(nome, ok, extra=''):
    print(('OK    ' if ok else 'FALHA ') + nome + ('' if ok else f'  {extra}'))
    if not ok: falhas.append(nome)

# vídeo falso da câmera: uma placa parada
img = Image.new('L', (640, 480), 90); d = ImageDraw.Draw(img)
d.rectangle([70, 170, 570, 310], fill=255)
fonte = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf', 60)
d.text((320, 240), 'BRA2E19', font=fonte, fill=0, anchor='mm')
video = TMP / 'placa.y4m'
with open(video, 'wb') as f:
    f.write(b'YUV4MPEG2 W640 H480 F10:1 Ip A1:1 C420jpeg\n')
    for _ in range(30): f.write(b'FRAME\n' + img.tobytes() + bytes([128]) * (640 * 480 // 2))

srv = subprocess.Popen(['php', '-S', f'127.0.0.1:{PORTA}', '-t', str(RAIZ)], env={**os.environ, 'CHAVEIRO_DADOS': str(DADOS)}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
ORC = [{'id': 'o1', 'numero': 7, 'criadoEm': '2026-12-12T13:00:00Z', 'validade': '2030-01-01', 'total': 30, 'observacoes': '<img src=x onerror=alert(1)>',
        'cliente': {'nome': 'Maria Secreta', 'telefone': '11999990000'}, 'produtos': [{'descricao': 'Cópia de chave', 'categoria': 'Chaves', 'qtd': 2, 'valor': 15}], 'extras': []}]

def painel_logado(p, url):
    p.goto(url); p.wait_for_timeout(2000)
    if p.is_visible('#login-usuario'):
        cod = DADOS / 'codigo-instalacao.txt'
        senha = (cod.read_text().strip() if cod.exists() else 'Senha#Dono2026') if url.startswith('http') else 'Senha#Dono2026'
        p.fill('#login-usuario', 'admin'); p.fill('#login-senha', senha); p.click('#form-login button[type=submit]'); p.wait_for_timeout(1500)
        if p.is_visible('#troca-senha'):
            p.fill('#troca-senha', 'Senha#Dono2026'); p.fill('#troca-senha2', 'Senha#Dono2026'); p.click('#form-troca button[type=submit]'); p.wait_for_timeout(2000)

def ir(p, tela, ms=2500):
    p.evaluate(f"location.hash='#{tela}'"); p.wait_for_timeout(ms)

def qr_do_orcamento(p):
    p.evaluate("o => localStorage.setItem('chaveiro_orcamentos_v2', JSON.stringify(o))", ORC)
    p.evaluate("window.dispatchEvent(new Event('dados-restaurados'))")
    ir(p, 'orcamentos', 800); p.click('[data-orc-view=salvos]'); p.wait_for_timeout(500)
    p.click('.orc-salvo-card [data-acao=qr]'); p.wait_for_timeout(1000)
    url = p.get_attribute('.qr-janela a[target=_blank]', 'href'); p.click('.qr-janela .btn-primario')
    return url

try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', f'--use-file-for-fake-video-capture={video}'])
        erros = []
        def pagina():
            c = b.new_context(permissions=[]); p = c.new_page(); p.on('pageerror', lambda e: erros.append(str(e))); return p
        # 1. arquivo aberto direto no computador (como o dono usa hoje)
        f = pagina(); painel_logado(f, (RAIZ / 'admin/index.html').as_uri())
        ir(f, 'catalogo', 6000)
        n = f.evaluate('window.CatalogoAdmin.galeria().length')
        checar('arquivo local: catálogo carrega sozinho', n > 0, n)
        f.click('#btn-catalogo-qr'); f.wait_for_timeout(500)
        checar('QR do catálogo aponta para o site', f.get_attribute('.qr-janela a[target=_blank]', 'href') == 'https://chaveirosenador.com.br/catalogo.php')
        checar('imagem do QR gerada', (f.get_attribute('.qr-janela img', 'src') or '').startswith('data:image'))
        f.click('.qr-janela .btn-primario')
        url = qr_do_orcamento(f)
        checar('local: QR do orçamento leva os itens no link', url and '/orcamento.html#d=' in url, url)
        pub = pagina(); pub.goto(BASE + '/orcamento.html#' + url.split('#')[1]); pub.wait_for_timeout(800)
        texto = pub.inner_text('body')
        checar('página pública mostra item e total', 'Cópia de chave' in texto and '30,00' in texto, texto)
        checar('link não leva dados do cliente', 'Maria' not in texto and 'Maria' not in json.dumps(url))
        checar('HTML colado vira texto, não código', pub.locator('#obs img').count() == 0)

        # 2. com servidor
        a = pagina(); painel_logado(a, BASE + '/admin/index.html')
        ir(a, 'catalogo', 7000)
        a.fill('#catalogo-categoria-nome', 'Categoria Publicada Agora'); a.dispatch_event('#catalogo-categoria-nome', 'change'); a.wait_for_timeout(7000)
        v = pagina(); r = v.goto(BASE + '/catalogo.php'); v.wait_for_timeout(1500)
        checar('catálogo público atualiza após editar', 'Categoria Publicada Agora' in v.content())
        checar('catálogo público isolado do painel', 'sandbox' in r.headers.get('content-security-policy', ''))
        checar('catálogo público desenha os produtos', len(v.inner_text('body')) > 500)
        url = qr_do_orcamento(a); a.wait_for_timeout(1500)
        checar('servidor: QR usa código secreto', url and '/orcamento.html?c=' in url, url)
        pub.goto(BASE + '/orcamento.html?' + url.split('?')[1]); pub.wait_for_timeout(1000)
        checar('orçamento público pelo código', 'Cópia de chave' in pub.inner_text('body') and 'Maria' not in pub.inner_text('body'), pub.inner_text('body'))
        pub.goto(BASE + '/orcamento.html?c=' + '0' * 32); pub.wait_for_timeout(800)
        checar('código errado não mostra nada', 'não encontrado' in pub.inner_text('body'))

        # 3. câmera no modo automático
        c = b.new_context(permissions=['camera']); p = c.new_page(); p.on('pageerror', lambda e: erros.append(str(e)))
        painel_logado(p, BASE + '/admin/index.html'); ir(p, 'patio', 800)
        p.click('#btn-ocr-iniciar')
        for _ in range(60):
            p.wait_for_timeout(1000)
            if 'BRA2E19' in (p.evaluate("localStorage.est_patio") or ''): break
        checar('câmera cadastra a placa sozinha', 'BRA2E19' in (p.evaluate("localStorage.est_patio") or ''), p.inner_text('#ocr-camera-status'))
        p.wait_for_timeout(6000)
        checar('câmera continua ligada', p.is_visible('#ocr-camera-video'))
        checar('não cadastra o mesmo carro duas vezes', len(json.loads(p.evaluate("localStorage.est_patio") or '[]')) == 1)
        checar('sem erros de JavaScript', not erros, erros[:3])
        b.close()
finally:
    srv.kill()
sys.exit(1 if falhas else 0)
