# Gera assets/css/icones-cs.css (ícones próprios do Chaveiro Senador, máscara de 1 cor + tom suave) e o catálogo JS do painel.
import json, re, urllib.parse
E = 'fill-rule="evenodd"'
def p(d, o=None, ev=False):
    return '<path %sd="%s"%s/>' % ('fill-rule="evenodd" ' if ev else '', d, ' fill-opacity="%s"' % o if o else '')
def st(d, w=2.2, o=None):
    return '<path d="%s" fill="none" stroke="#000" stroke-width="%s" stroke-linecap="round" stroke-linejoin="round"%s/>' % (d, w, ' stroke-opacity="%s"' % o if o else '')
I = {}
I['chave'] = ('Chave', p('M7.5 7.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zm0 2.7a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6z', ev=True) + p('M11.6 10.9H22v2.2h-.4v2.1h-2v-2.1h-1v2.9h-2v-2.9h-5z'))
I['chave-codificada'] = ('Chave codificada', p('M6 7h4a3 3 0 0 1 3 3v4a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-4a3 3 0 0 1 3-3zm0 3.2a.8.8 0 0 0-.8.8v2c0 .4.4.8.8.8h4a.8.8 0 0 0 .8-.8v-2a.8.8 0 0 0-.8-.8z', ev=True) + p('M13 10.9h8.2a.8.8 0 0 1 .8.8v.6a.8.8 0 0 1-.8.8H19v1.600h-2v-1.600h-4z') + p('M8 11a1.200 1.200 0 1 0 0 2.400A1.200 1.200 0 0 0 8 11z', .45))
I['controle'] = ('Controle e alarme', p('M10 2h4a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4zm2 3.800a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400zM9.200 12.700a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600zm5.600 0a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600zM9.200 16.700a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600zm5.600 0a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600z', ev=True))
I['cadeado'] = ('Cadeado', p('M12 2a5.500 5.500 0 0 0-5.500 5.500V10h2.600V7.500a2.900 2.900 0 0 1 5.800 0V10h2.600V7.500A5.500 5.500 0 0 0 12 2z') + p('M6.500 10h11a2.500 2.500 0 0 1 2.500 2.500v6a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 18.500v-6A2.500 2.500 0 0 1 6.500 10zM12 13.200a1.700 1.700 0 0 0-.9 3.100V18h1.800v-1.700a1.700 1.700 0 0 0-.9-3.100z', ev=True))
I['cadeado-aberto'] = ('Cadeado aberto', p('M12 2a5.500 5.500 0 0 0-5.500 5.500V10h2.600V7.500a2.900 2.900 0 0 1 5.600-1l2.500-.8A5.500 5.500 0 0 0 12 2z') + p('M6.500 10h11a2.500 2.500 0 0 1 2.500 2.500v6a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 18.500v-6A2.500 2.500 0 0 1 6.500 10zM12 13.200a1.700 1.700 0 0 0-.9 3.100V18h1.800v-1.700a1.700 1.700 0 0 0-.9-3.100z', ev=True))
I['fechadura-porta'] = ('Porta e fechadura', p('M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM8 5v4.800h5.500V5zm0 9.200V19h5.500v-4.800zM15.500 10.600a1.400 1.400 0 1 0 0 2.800 1.400 1.400 0 0 0 0-2.800z', ev=True))
I['fechadura-digital'] = ('Fechadura digital', p('M9 2h6a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3zm1.200 3.950a1.050 1.050 0 1 0 0 2.100 1.050 1.050 0 0 0 0-2.100zm3.600 0a1.050 1.050 0 1 0 0 2.100 1.050 1.050 0 0 0 0-2.100zM10.200 9.350a1.050 1.050 0 1 0 0 2.100 1.050 1.050 0 0 0 0-2.100zm3.600 0a1.050 1.050 0 1 0 0 2.100 1.050 1.050 0 0 0 0-2.100zM10.200 12.750a1.050 1.050 0 1 0 0 2.100 1.050 1.050 0 0 0 0-2.100zm3.600 0a1.050 1.050 0 1 0 0 2.100 1.050 1.050 0 0 0 0-2.100zM12 16.600a1.400 1.400 0 0 0-.7 2.600V20h1.400v-.8a1.400 1.400 0 0 0-.7-2.600z', ev=True))
I['cofre'] = ('Cofre', p('M4.500 4h15A2.500 2.500 0 0 1 22 6.500v11a2.500 2.500 0 0 1-2.500 2.500h-15A2.500 2.500 0 0 1 2 17.500v-11A2.500 2.500 0 0 1 4.500 4zm.7 2.500a.7.7 0 0 0-.7.7v9.600a.7.7 0 0 0 .7.7h13.600a.7.7 0 0 0 .7-.7V7.200a.7.7 0 0 0-.7-.7z', ev=True) + p('M12 8.800a3.200 3.200 0 1 0 0 6.400 3.200 3.200 0 0 0 0-6.400zm0 2.100a1.100 1.100 0 1 1 0 2.200 1.100 1.100 0 0 1 0-2.200z', ev=True) + p('M5 20h3v1.500H5zm11 0h3v1.500h-3z'))
I['carro'] = ('Carro', p('M3.200 14.200l1.400-4.100A2.600 2.600 0 0 1 7.100 8.400h9.800a2.600 2.600 0 0 1 2.500 1.700l1.400 4.100A2 2 0 0 1 22 16v2.200a1 1 0 0 1-1 1h-1.200a2.600 2.600 0 0 1-5.200 0H9.400a2.600 2.600 0 0 1-5.200 0H3a1 1 0 0 1-1-1V16a2 2 0 0 1 1.200-1.800zM7.300 10h3.700v3H6.200l.6-2a.6.6 0 0 1 .5-1zM13 10h3.700a.6.6 0 0 1 .5.400l.7 2.600H13zM6.800 18.200a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm10.400 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2z', ev=True))
I['moto'] = ('Moto', st('M6 16.500L9.500 10H14l3.500 6.500', 2.2) + st('M14 10l-1-3h3', 2.200) + st('M8 8h4', 2.200) + '<circle cx="5.500" cy="16.500" r="3.200" fill="none" stroke="#000" stroke-width="2.200"/><circle cx="18.500" cy="16.500" r="3.200" fill="none" stroke="#000" stroke-width="2.200"/>')
I['porta-aberta'] = ('Porta aberta', p('M3.500 3.800L13 2v20l-9.500-1.800zM10.200 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2z', ev=True) + p('M15 4h5.500v16H15z', .4))
I['escudo'] = ('Escudo de segurança', p('M12 2l8 3v6c0 5-3.400 8.700-8 11-4.600-2.300-8-6-8-11V5zm0 6.500a2 2 0 0 0-1 3.700V15h2v-2.800a2 2 0 0 0-1-3.700z', ev=True))
I['sirene'] = ('Emergência 24 horas', p('M12 4a6 6 0 0 0-6 6v6h12v-6a6 6 0 0 0-6-6z') + p('M4 17.500h16a1 1 0 0 1 1 1V20H3v-1.500a1 1 0 0 1 1-1z') + st('M12 1v1.200M4.300 4.300l.9.9M19.700 4.300l-.9.9M1.800 10h1.200M21 10h1.200', 2))
I['relogio'] = ('Horário', p('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1 4.500v5.200l3.600 2.100 1-1.700L13 11V6.500z', ev=True))
I['local'] = ('Endereço e bairros', p('M12 2a7.500 7.500 0 0 0-7.500 7.500c0 5.200 6 11.500 7.100 12.400a.6.6 0 0 0 .8 0c1.100-.9 7.100-7.200 7.100-12.400A7.500 7.500 0 0 0 12 2zm0 4.700a2.800 2.800 0 1 1 0 5.600 2.800 2.800 0 0 1 0-5.600z', ev=True))
I['telefone'] = ('Telefone', p('M6.600 2.500c.5 0 .9.300 1.100.700l1.400 3.300c.2.500.1 1-.3 1.300L7.400 9c1.100 2.300 3 4.200 5.400 5.400l1.200-1.400c.3-.4.8-.5 1.300-.3l3.300 1.400c.4.200.7.600.7 1.100v2.700c0 1.200-1 2.100-2.200 2.100C9.700 19.800 4.200 14.300 4.400 4.700c0-1.200 1-2.200 2.200-2.200z'))
I['mensagem'] = ('Mensagem', p('M12 2a10 10 0 0 0-8.600 15.100L2 22l5-1.300A10 10 0 1 0 12 2zM8 10.800a1.200 1.200 0 1 1 0 2.400 1.200 1.200 0 0 1 0-2.400zm4 0a1.200 1.200 0 1 1 0 2.400 1.200 1.200 0 0 1 0-2.400zm4 0a1.200 1.200 0 1 1 0 2.400 1.200 1.200 0 0 1 0-2.400z', ev=True))
I['carimbo'] = ('Carimbo', p('M12 2a3 3 0 0 0-3 3c0 1.400.8 2.200 1.800 2.700V11H7a3 3 0 0 0-3 3v2h16v-2a3 3 0 0 0-3-3h-3.800V7.700A3 3 0 0 0 12 2z') + p('M3 18h18v2.500a.5.5 0 0 1-.5.500h-17a.5.5 0 0 1-.5-.5z'))
I['faca'] = ('Afiação', p('M3 21c0-6 3-12 10.500-16.500l3.800 3.800C12.500 16 7 19.500 3 21z') + p('M15 3.500l.9-.9a1.600 1.600 0 0 1 2.200 0l2.300 2.300a1.600 1.600 0 0 1 0 2.200l-.9.900z', .5))
I['orcamento'] = ('Orçamento', p('M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm1.500 6v1.800h4V8zm0 4v1.800h9V12zm0 4v1.800h6V16z', ev=True))
I['cartao'] = ('Pagamento', p('M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM2 9v2.500h20V9zm3 5v2h4v-2z', ev=True))
I['ferramenta'] = ('Ferramenta', '<circle cx="16.200" cy="7.800" r="3.600" fill="none" stroke="#000" stroke-width="2.400"/>' + st('M13.800 10.200L5.500 18.500', 3.600))
I['olho-magico'] = ('Olho mágico', p('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM4.500 12c1.800-3.200 4.500-4.800 7.500-4.800s5.700 1.600 7.500 4.800c-1.800 3.200-4.500 4.800-7.500 4.800S6.300 15.200 4.500 12z', ev=True) + p('M12 9.800a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400z'))
I['casa'] = ('Residência', p('M12 2.500l9.500 8H19V20a1.500 1.500 0 0 1-1.500 1.500H14V15h-4v6.500H6.500A1.500 1.500 0 0 1 5 20v-9.500H2.500z'))
I['empresa'] = ('Empresa e condomínio', p('M5 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v4h2a2 2 0 0 1 2 2v10zM8 6v2h2V6zm4 0v2h2V6zm-4 4.500v2h2v-2zm4 0v2h2v-2zM9 16v5h4v-5zm9-3.500v2h1v-2z', ev=True))
I['pergunta'] = ('Dúvida', p('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 4.500c-1.900 0-3.200 1.200-3.200 2.800h1.900c0-.6.500-1 1.300-1s1.300.4 1.300 1c0 1.500-2.300 1.500-2.300 3.700h1.900c0-1.300 2.300-1.600 2.300-3.700 0-1.600-1.300-2.800-3.200-2.800zm0 9.100a1.100 1.100 0 1 0 0 2.200 1.100 1.100 0 0 0 0-2.200z', ev=True))
I['alerta'] = ('Atenção', p('M12 2.500a1.800 1.800 0 0 1 1.600.9l8.200 14.400a1.800 1.800 0 0 1-1.600 2.700H3.800a1.800 1.800 0 0 1-1.600-2.700L10.400 3.400A1.800 1.800 0 0 1 12 2.500zM11 8.500V14h2V8.500zm1 7a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400z', ev=True))
I['portao'] = ('Portão', p('M2 3h2.500v18H2zM19.500 3H22v18h-2.500zM7 5h1.800v14H7zM11.100 5h1.800v14h-1.800zM15.200 5H17v14h-1.800z') + p('M4.500 8h15v2h-15zM4.500 15h15v2h-15z', .4))
I['bateria'] = ('Pilhas e baterias', p('M4 7h14a2 2 0 0 1 2 2v1h1.500v4H20v1a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zm7.500 2l-3 4h2.300l-.8 3 3.500-4.500h-2.300z', ev=True))
I['miolo'] = ('Miolo e cilindro', p('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 5.800a2.400 2.400 0 0 0-1.200 4.500l-.8 4.700h4l-.8-4.700A2.400 2.400 0 0 0 12 7.800z', ev=True))
I['estrela'] = ('Qualidade', p('M12 2l2.900 6.300 6.800.7-5.100 4.600 1.500 6.700L12 16.800 5.900 20.300l1.500-6.700L2.300 9l6.800-.7z'))
I['caminhao-guincho'] = ('Atendimento no local', p('M2 6h11v10H2zM14 9h4l3 3.500V16h-7z', .45) + p('M6.500 15.800a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400zm11 0a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400z') + p('M2 14h20v2H2z'))
# --- ícones extras para o catálogo ---
_ch = I['chave'][1]
I['copia-chave'] = ('Cópia de chaves', '<g opacity=".45" transform="translate(3 -3.400) scale(.800)">%s</g><g transform="translate(0 6.600) scale(.800)">%s</g>' % (_ch, _ch))
I['chaveirinho'] = ('Chaveirinho', '<circle cx="9" cy="8.500" r="5.200" fill="none" stroke="#000" stroke-width="2.200"/>' + p('M3 15h7a1.500 1.500 0 0 1 1.500 1.500v3A1.500 1.500 0 0 1 10 21H3a1.500 1.500 0 0 1-1.500-1.500v-3A1.500 1.500 0 0 1 3 15zm2.500 1.900a.9.9 0 1 0 0 1.800.9.9 0 0 0 0-1.800z', .45, True) + p('M17 11a3.300 3.300 0 1 1 0 6.600A3.300 3.300 0 0 1 17 11zm0 1.900a1.400 1.400 0 1 0 0 2.800 1.400 1.400 0 0 0 0-2.800zM19.200 17.200l2.300 2.300-1.400 1.400-2.300-2.300z', ev=True))
I['chave-tetra'] = ('Chave tetra', p('M5.500 6.500a4.200 4.200 0 1 1 0 8.400 4.200 4.200 0 0 1 0-8.400zm0 2.600a1.600 1.600 0 1 0 0 3.200 1.600 1.600 0 0 0 0-3.200z', ev=True) + p('M9.200 9.200H22v3.200H9.200zM13 10.800m-.8 0a.8.8 0 1 0 1.600 0 .8.8 0 1 0-1.600 0M16 10.800m-.8 0a.8.8 0 1 0 1.600 0 .8.8 0 1 0-1.600 0M19 10.800m-.8 0a.8.8 0 1 0 1.600 0 .8.8 0 1 0-1.600 0', ev=True))
I['chave-canivete'] = ('Chave canivete', p('M3 8a2.500 2.500 0 0 1 2.500-2.500H11A2.500 2.500 0 0 1 13.500 8v8a2.500 2.500 0 0 1-2.500 2.500H5.500A2.500 2.500 0 0 1 3 16zm5.250 1.800a1.100 1.100 0 1 0 0 2.200 1.100 1.100 0 0 0 0-2.200z', ev=True) + p('M14.500 9.500H22v3.200h-2v-1.200h-1.500v1.200h-1.800v-1.200H14.500z', .75))
def svg(inner): return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">%s</svg>' % inner
css = ['/* Ícones próprios do Chaveiro Senador (gerado por scripts/gerar-icones-cs.py). Uma cor (currentColor) + tom suave. Uso: <i class="ri-cs-chave"></i> */',
 '[class^="ri-cs-"],[class*=" ri-cs-"]{display:inline-block;width:1em;height:1em;line-height:1;vertical-align:-.125em;background-color:currentColor;-webkit-mask:var(--cs-ico) center/contain no-repeat;mask:var(--cs-ico) center/contain no-repeat;font-style:normal}']
for k,(n,inner) in I.items():
    css.append('.ri-cs-%s{--cs-ico:url("data:image/svg+xml,%s")}' % (k, urllib.parse.quote(svg(inner), safe="/:=' ,.-()")))
open('assets/css/icones-cs.css','w',encoding='utf-8').write('\n'.join(css)+'\n')
js = ['/** Ícones próprios do Chaveiro Senador (gerado por scripts/gerar-icones-cs.py). */','window.IconesCS = ' + json.dumps([{'classe':'ri-cs-'+k,'nome':n,'grupo':'Ícones do Chaveiro Senador'} for k,(n,_) in I.items()], ensure_ascii=False) + ';']
open('admin/js/nucleo/icones-cs.js','w',encoding='utf-8').write('\n'.join(js)+'\n')
# folha de prévia
cells=''.join('<g transform="translate(%d,%d)"><rect width="104" height="104" rx="14" fill="#f3f6f1"/><g transform="translate(28,14) scale(2)" fill="#12351f" stroke-opacity="1">%s</g><text x="52" y="98" font-size="9" text-anchor="middle" fill="#334">%s</text></g>' % (8+(i%7)*112, 8+(i//7)*112, inner, n) for i,(k,(n,inner)) in enumerate(I.items()))
open('/tmp/previa-icones.svg','w',encoding='utf-8').write('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="%d" viewBox="0 0 800 %d"><rect width="100%%" height="100%%" fill="#fff"/>%s</svg>' % (8+((len(I)+6)//7)*112, 8+((len(I)+6)//7)*112, cells))
cat_js = {k: 'data:image/svg+xml,' + urllib.parse.quote(svg(inner), safe="/:=,.-") for k,(n,inner) in I.items()}
_f = r"""
function iconeCat(v) {
    var m = /^cs:([a-z0-9-]+)$/.exec(String(v == null ? '' : v));
    if (m && ICONES_CS[m[1]]) return '<span class="cs-ico" style="--m:url(\'' + ICONES_CS[m[1]] + '\')" role="img" aria-hidden="true"></span>';
    return esc(v);
}
"""
open('catalogo/src/js/icones-cs.js','w',encoding='utf-8').write('/* Ícones próprios do Chaveiro Senador para as categorias do catálogo (gerado por scripts/gerar-icones-cs.py). */\nconst ICONES_CS = ' + json.dumps(cat_js, ensure_ascii=False) + ';' + _f)
print(len(I),'ícones')
