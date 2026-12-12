"""
Gera a versão reduzida dos ícones Remix Icon usada pelo site.

O pacote completo (remixicon.css + remixicon.woff2) tem mais de 2.000 ícones
e pesa ~266 KB. Este script procura as classes "ri-..." usadas nas páginas,
no painel e nos scripts e gera:
    assets/vendor/remixicon/remixicon-site.css    (só as regras usadas)
    assets/vendor/remixicon/remixicon-site.woff2  (só os desenhos usados)

Uso (na pasta do site):  python ferramentas/icones.py
Precisa de:              pip install fonttools brotli
Rode de novo sempre que usar um ícone novo.
"""
import glob
import os
import re

from fontTools import subset
from fontTools.ttLib import TTFont

PASTA = 'assets/vendor/remixicon/'
css = open(PASTA + 'remixicon.css', encoding='utf-8').read()
# nome do ícone -> código do caractere na fonte
mapa = dict(re.findall(r'\.(ri-[a-z0-9-]+):before\s*\{\s*content:\s*"\\([0-9a-f]+)";', css))

# arquivos onde os ícones aparecem
fontes = (glob.glob('*.html') + glob.glob('admin/*.html') + glob.glob('assets/js/*.js') +
          glob.glob('admin/js/**/*.js', recursive=True) + ['assets/css/site.css', 'admin/css/admin.css'])
usados = set()
for f in fontes:
    if f.endswith('.min.js'):
        continue
    usados |= set(re.findall(r'\bri-[a-z0-9]+(?:-[a-z0-9]+)*', open(f, encoding='utf-8').read()))
usados = {u for u in usados if u in mapa}
# caracteres usados direto no CSS (ex.: content: "\ea4e" na seta das marcas)
diretos = set()
for f in ['assets/css/site.css', 'admin/css/admin.css']:
    diretos |= set(re.findall(r'content:\s*"\\(e[0-9a-f]{3}|f[0-9a-f]{3})"', open(f, encoding='utf-8').read()))
codigos = sorted({int(mapa[u], 16) for u in usados} | {int(c, 16) for c in diretos})

# fonte só com os desenhos usados
opcoes = subset.Options()
opcoes.flavor = 'woff2'
opcoes.layout_features = []
opcoes.name_IDs = ['*']
fonte = TTFont(PASTA + 'remixicon.woff2')
cortador = subset.Subsetter(opcoes)
cortador.populate(unicodes=codigos)
cortador.subset(fonte)
fonte.flavor = 'woff2'
fonte.save(PASTA + 'remixicon-site.woff2')

regras = '\n'.join('.%s:before { content: "\\%s"; }' % (u, mapa[u]) for u in sorted(usados))
open(PASTA + 'remixicon-site.css', 'w', encoding='utf-8').write(
    '/*\n'
    '* Remix Icon v3.5.0 - versão reduzida para o site Chaveiro Senador\n'
    '* https://remixicon.com - Licença Apache 2.0 (Copyright RemixIcon.com)\n'
    '* Contém só os %d ícones usados. Gerado por ferramentas/icones.py:\n'
    '* não edite à mão; a versão completa continua em remixicon.css.\n'
    '*/\n'
    '@font-face{font-family:"remixicon";src:url("remixicon-site.woff2") format("woff2");font-display:swap}\n'
    '[class^="ri-"],[class*=" ri-"]{font-family:"remixicon"!important;font-style:normal;'
    '-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}\n%s\n' % (len(usados), regras))
print('%d ícones; css %d bytes; fonte %d bytes' % (len(usados), os.path.getsize(PASTA + 'remixicon-site.css'),
                                                   os.path.getsize(PASTA + 'remixicon-site.woff2')))
