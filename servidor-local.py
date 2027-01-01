# Servidor local de desenvolvimento: igual ao "python -m http.server", mas manda o navegador
# sempre buscar a versão mais nova dos arquivos (assim o que eu mudo aparece sem Ctrl+F5).
#
# Segurança: só atende o próprio computador (Host localhost/127.0.0.1), não entrega o código-fonte
# do servidor (.php, .py, .bat, .git, chaveiro-dados, testes...) e não executa PHP. O painel aqui roda em "modo local".
import os
import re
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlsplit

HOSTS_PERMITIDOS = re.compile(r'^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$', re.I)
# pastas que nunca saem pelo servidor local
PASTAS_BLOQUEADAS = {'chaveiro-dados', 'servidor', 'testes', 'node_modules', 'scripts', 'ferramentas', 'graft', 'docs', 'claude outputs', 'seguranca-armadilha', '.git', '.trail'}
# arquivos de projeto que não precisam sair (o site e o painel não os pedem)
ARQUIVOS_BLOQUEADOS = {'seguranca.md', 'seguranca-testes-no-ar.md', 'claude.md', 'readme.md', 'package.json', 'package-lock.json', '_headers', 'netlify.toml', 'password.txt'}
# catalogo/dist guarda arquivos de 3 MB: só os dois que a tela Catálogo do painel local abre
DIST_LIBERADOS = {'catalogo-chaveiro-senador-corrigido.html', 'catalogo-modelo.js'}
EXTENSOES_BLOQUEADAS = ('.php', '.py', '.bat', '.ps1', '.sqlite', '.sqlite3', '.db', '.bin', '.cifrado', '.log', '.env', '.bak', '.sql', '.lock')


# Diz se o endereço pedido aponta para algo que não pode sair: pasta ou arquivo bloqueado, pasta oculta, backup, extensão perigosa ou arquivo de catalogo/dist fora da lista liberada.
def caminho_bloqueado(caminho):
    partes = [p for p in unquote(urlsplit(caminho).path).replace('\\', '/').split('/') if p]
    for p in partes:
        minusculo = p.lower()
        if minusculo in PASTAS_BLOQUEADAS or minusculo.startswith('_backup') or minusculo.startswith('.'):
            return True
    if partes and partes[-1].lower() in ARQUIVOS_BLOQUEADOS:
        return True
    baixas = [p.lower() for p in partes]
    if 'dist' in baixas and 'catalogo' in baixas:
        i = baixas.index('dist')
        if baixas[i - 1:i] == ['catalogo'] and (len(baixas) != i + 2 or baixas[-1] not in DIST_LIBERADOS):
            return True
    return bool(partes) and partes[-1].lower().endswith(EXTENSOES_BLOQUEADAS)


# Texto da política de segurança (CSP) do painel; lê de admin/.htaccess para ficar igual ao que vai ao ar.
def _csp_do_painel():
    # mesmo cabeçalho que admin/.htaccess manda no ar (lido do arquivo, para não ficar diferente)
    try:
        with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'admin', '.htaccess'), encoding='utf-8') as f:
            m = re.search(r'Content-Security-Policy\s+"([^"]+)"', f.read())
            if m:
                return m.group(1)
    except OSError:
        pass
    return "frame-ancestors 'none'"


CSP_PAINEL = _csp_do_painel()


# Atendente do servidor: só aceita GET e HEAD de dentro do computador, nunca guarda cache e manda os cabeçalhos de segurança.
class SemCache(SimpleHTTPRequestHandler):
    # Confere o Host e o caminho antes de entregar qualquer arquivo.
    def _liberado(self):
        if not HOSTS_PERMITIDOS.match(self.headers.get('Host', '')):
            self.send_error(403, 'Host nao permitido')
            return False
        if caminho_bloqueado(self.path):
            self.send_error(404, 'Nao encontrado')
            return False
        return True

    def do_GET(self):
        if self._liberado():
            super().do_GET()

    def do_HEAD(self):
        if self._liberado():
            super().do_HEAD()

    def do_POST(self):
        self.send_error(405, 'Metodo nao permitido')

    # Cabeçalhos de segurança em toda resposta (sem cache, nosniff, sem iframe, CSP e referrer).
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, max-age=0')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Frame-Options', 'DENY')
        no_painel = urlsplit(self.path).path.lower().startswith('/admin')
        self.send_header('Content-Security-Policy', CSP_PAINEL if no_painel else "frame-ancestors 'none'")
        self.send_header('Referrer-Policy', 'no-referrer' if no_painel else 'strict-origin-when-cross-origin')
        super().end_headers()


# Porta pelo primeiro argumento (padrão 4177); escuta só em 127.0.0.1.
porta = int(sys.argv[1]) if len(sys.argv) > 1 else 4177
ThreadingHTTPServer(('127.0.0.1', porta), SemCache).serve_forever()
