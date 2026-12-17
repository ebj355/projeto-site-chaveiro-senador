# Chaveiro Senador

Documentação técnica completa do projeto do site institucional, catálogo digital e painel administrativo do **Chaveiro Senador**, em Santo André - SP.

O repositório combina páginas HTML estáticas, CSS gerado com Tailwind/esbuild, JavaScript no navegador, PHP com SQLite no painel, OCR local no navegador e um catálogo standalone editável.

## Índice

- [Visão geral](#visao-geral)
- [Tecnologias](#tecnologias)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Páginas públicas](#paginas-publicas)
- [Executar localmente](#executar-localmente)
- [Compilação dos arquivos](#compilacao-dos-arquivos)
- [Painel administrativo](#painel-administrativo)
- [Catálogo digital](#catalogo-digital)
- [API PHP](#api-ph)
- [Dados e armazenamento](#dados-e-armazenamento)
- [OCR de placas](#ocr-de-placas)
- [SEO e publicação](#seo-e-publicacao)
- [Testes](#testes)
- [Segurança e operação](#seguranca-e-operacao)
- [Backup e restauração](#backup-e-restauracao)
- [Arquivos gerados](#arquivos-gerados)
- [Convenções de manutenção](#convencoes-de-manutencao)
- [Solucao de problemas](#solucao-de-problemas)

## Visão geral

O projeto atende três fluxos principais:

1. **Site institucional**: apresenta serviços, cidade/ABC, sobre a empresa, galeria, parcerias, localização e contato.
2. **Painel administrativo**: controla pátio, histórico, relatórios, faturamento, usuários, auditoria, dados da empresa, catálogo e orçamentos.
3. **Catálogo digital**: oferece uma publicação em uma página HTML única, com editor próprio e geração/importação no computador.

O site pode ser hospedado em servidores estáticos simples. O painel publicado exige PHP, SQLite e persistência em disco.

## Tecnologias

### Front-end público

- HTML5 e JavaScript puro.
- Tailwind CSS 3 gerado localmente.
- esbuild para minificação.
- Remix Icon.
- Fontes Bricolage Grotesque e Inter, localmente hospedadas.
- Google Maps incorporado apenas nas páginas que usam mapa.
- Web APIs: câmera, geolocalização quando utilizada pelo navegador, localStorage e impressão.

### Painel

- HTML, CSS próprio e JavaScript modular.
- PHP 8 no servidor.
- SQLite/PDO.
- Tesseract.js e arquivos WebAssembly para OCR.
- QR Code gerado no navegador.
- CSS separado de `admin/css/admin.css`.
- Visual verde/amarelo alinhado ao site.
- Fontes locais Bricolage Grotesque e Inter.
- Ícones Remix hospedados no próprio projeto.

### Catálogo

- HTML/CSS/JavaScript sem dependências em tempo de execução.
- Node.js 18 ou superior para build e importação.
- Playwright para testes end-to-end.

### Automacao

- GitHub Actions com Gitleaks, Semgrep e OSV-Scanner.
- Scripts locais em Batch e PowerShell.
- Trail para gerar mapa resumido do código em `graft/`.

## Estrutura do projeto

```text
.
├── *.html                         Páginas públicas e utilitárias
├── assets/
│   ├── css/                       CSS próprio, Tailwind e estilos por página
│   ├── fonts/                     Fontes locais e licenças
│   ├── js/                        JavaScript público
│   └── vendor/remixicon/          Icones locais
├── admin/
│   ├── index.html                 Interface do painel
│   ├── css/admin.css              Estilos do painel
│   ├── js/app.js                  Inicializacao e navegacao
│   ├── js/nucleo/                 Sessao, seguranca, servidor e OCR
│   ├── js/telas/                  Telas do painel
│   ├── js/vendor/qrcode.js        QR Code
│   └── assets/ocr/                Tesseract, worker e modelo de idioma
├── api/
│   ├── painel.php                 Servicos autenticados e dados do painel
│   └── ip.php                     Identificacao de IP usada pela aplicacao
├── catalogo/
│   ├── src/                       Fonte oficial do catálogo
│   ├── editor/                    Editor no navegador
│   ├── dist/                      Arquivos prontos/gerados
│   ├── ferramentas/               Build e importacao
│   ├── testes/                    Testes unitarios e Playwright
│   └── docs/                      Documentacao operacional do catálogo
├── ferramentas/
│   ├── build.mjs                  Build do site e cópia do OCR
│   ├── icones.py                  Utilitario de ícones
│   ├── restaurar-backup.php       Restauracao de dados
│   └── tailwind.config.js         Configuracao do Tailwind
├── testes/
│   ├── *.e2e.py                   Testes Selenium/Playwright do painel
│   ├── ocr-placa.test.js          Teste local do OCR
│   ├── ocr-browser.js             Servico do teste no navegador
│   └── fixtures/                  Imagens sinteticas para OCR
├── imagens/
│   ├── banner/                    Banner principal
│   ├── galeria/                   Fotos da empresa e dos serviços
│   ├── logo-site/                 Logos em formatos responsivos
│   ├── logos-carros/              Marcas atendidas
│   └── marcas/fontes-veiculos.json
├── catalogo.php                   Entrada pública do catálogo
├── orcamento.html                 Visualizacao pública de orçamento
├── sitemap.xml                    Mapa de URLs para buscadores
├── robots.txt                     Instrucoes para crawlers
├── package.json                   Build e dependencias do site
├── package-lock.json              Versoes instaladas
├── abrir-site-local.bat           Servidor Python local no Windows
├── SEGURANCA.md                   Regras obrigatorias do projeto
├── CLAUDE.md                      Instrucao curta para ferramentas de IA
└── graft/                         Mapa tecnico gerado pelo Trail
```

Arquivos `node_modules/`, backups, bancos locais, pasta `chaveiro-dados/`, `graft/` e arquivos temporarios são ignorados pelo Git conforme `.gitignore`.

## Páginas públicas

| Arquivo | Finalidade |
|---|---|
| `index.html` | Redirecionamento para a página principal. |
| `chaveiro-em-santo-andre.html` | Página principal, com redesign atual em Bricolage Grotesque/Inter. |
| `chaveiro-perto-de-mim-santo-andre.html` | Quem somos e história da empresa. |
| `servicos-de-chaveiro-santo-andre.html` | Serviços e busca de modelos de veículos. |
| `chave-quebrou-porta-travou-santo-andre.html` | Artigos, respostas, busca e filtros por assunto. |
| `telefone-whatsapp-chaveiro-santo-andre.html` | Contato, formulário e localização. |
| `orcamento.html` | Página pública de visualização de orçamento. |
| `catalogo.php` | Entrega/roteamento público do catálogo. |

`chaveiro-maua.html` e `chaveiro-diadema.html` permanecem como fontes para a importação de conteúdo do painel. O `.htaccess` redireciona acessos públicos para a página unificada; as duas fontes não aparecem no sitemap.

O arquivo principal mantém o título público **Chaveiro em Santo André** e os textos institucionais existentes. Ajustes visuais devem continuar a partir da implementação atual, sem substituir o design inteiro.

## Executar localmente

### Windows

Execute:

```bat
abrir-site-local.bat
```

O script inicia um servidor Python na porta `4177`, limitado a `127.0.0.1`, aguarda a página principal ficar disponível e abre o navegador. Para encerrar, feche a janela minimizada do servidor.

Alternativamente:

```powershell
cd "D:\Copia de Arquivos importantes\Projetos Ti\Chaveiro em Santo André _ Chaveiro Senador - Serviços Residenciais e Automotivos"
python -m http.server 4177 --bind 127.0.0.1
```

URLs locais:

- Site: `http://127.0.0.1:4177/chaveiro-em-santo-andre.html`
- Painel: `http://127.0.0.1:4177/admin/index.html`
- Teste OCR: `http://127.0.0.1:4177/testes/ocr-browser.html`

### Requisitos

- Navegador moderno.
- Python 3 para servir arquivos localmente.
- Node.js 18 ou superior para build Tailwind/esbuild e catálogo.
- PHP 8 e SQLite/PDO para o painel publicado ou em ambiente PHP local.
- Chromium com Playwright apenas para testes e2e do catálogo.

## Compilacao dos arquivos

Instale as dependências principais:

```powershell
npm install
```

Execute o build completo:

```powershell
npm run build
```

Esse comando:

1. Minifica `assets/css/site.css` em `assets/css/site.min.css`.
2. Minifica `assets/js/site.js` em `assets/js/site.min.js`.
3. Gera `assets/css/tailwind.min.css` a partir das classes encontradas nas páginas e scripts.
4. Copia Tesseract.js, worker, WebAssembly e modelo inglês para `admin/assets/ocr/`.

O build detecta novas classes Tailwind conforme `ferramentas/tailwind.config.js`. Execute o build após alterar classes públicas, CSS próprio, JavaScript próprio ou dados usados pelo Tailwind.

Para recompilar apenas o CSS Tailwind:

```powershell
npm run build:css
```

As imagens locais em `imagens/` foram otimizadas no próprio nome e caminho.
As referências usam `?v=20261212a` para evitar cópias antigas no navegador.

Arquivos estáticos podem usar cache longo no navegador. O `.htaccess` aplica essa regra em
hospedagens Apache; o `_headers` aplica regras equivalentes no Netlify. CSS, JavaScript e imagens
com versão na URL ficam em cache por um ano. Fontes, ícones e `fonte.css`, que não têm versão na
URL, ficam em cache por 30 dias. Atualize as versões nos links quando alterar arquivos versionados.

## Painel administrativo

A interface fica em `admin/index.html`.

### Identidade visual

O painel usa a mesma linguagem visual do site:

- fundo grafite `#1a1d1c` para áreas fortes do menu;
- verde de ação `#0b7a3b`;
- amarelo de destaque `#facc15`;
- tinta escura `#14201a`;
- fundo claro do tipo névoa `#f3f6f2`;
- títulos em Bricolage Grotesque;
- textos em Inter;
- ícones Remix locais.

As regras principais ficam em `admin/css/admin.css` e em `admin/css/acesso-verde.css`.
O `theme-color` do painel acompanha o fundo grafite do site.

### Telas

O painel possui rotas por hash:

| Rota | Tela |
|---|---|
| `#painel` | Visao geral e contadores |
| `#patio` | Entradas, saidas e pesquisa de veículos |
| `#historico` | Histórico de movimentações |
| `#relatorios` | Relatorios operacionais |
| `#faturamento` | Faturamento e valores |
| `#usuarios` | Usuarios e perfis |
| `#auditoria` | Eventos encadeados por hash |
| `#config` | Configuracoes e dados da empresa |
| `#catalogo` | Publicacao e edição do catálogo |
| `#faq-dicas` | Categorias e itens públicos de FAQ e dicas |
| `#orcamentos` | Clientes e orcamentos |

### Estrutura JavaScript do painel

- `app.js`: inicialização, navegação, sessão, atalhos e atualização.
- `nucleo/armazenamento.js`: persistência local/servidor.
- `nucleo/auditoria.js`: registro encadeado de ações.
- `nucleo/limitador.js`: limite de ações sensíveis.
- `nucleo/ocr-placa.js`: extração e estabilidade da leitura.
- `nucleo/qr.js`: geração de QR Codes.
- `nucleo/regras-estacionamento.js`: regras de entradas e permanência.
- `nucleo/seguranca.js`: proteções do navegador e sessão.
- `nucleo/servidor.js`: comunicação com `api/painel.php`.
- `nucleo/sessao.js`: usuário, perfil e expiração.
- `telas/faq-dicas.js`: CRUD de categorias e itens do FAQ e das dicas.
- `telas/*.js`: implementação de cada módulo.
- `ui.js`: elementos, modais, erros e mensagens.

### Primeiro acesso

Não existe senha padrão no código.

- Ambiente local: usuário `admin`; a senha é criada no primeiro login.
- Ambiente publicado: o painel solicita o código de instalação encontrado em `chaveiro-dados/codigo-instalacao.txt`, uma pasta acima da raiz pública. Depois é necessário criar uma senha nova.

Em ambos os casos, a senha deve ter pelo menos 12 caracteres com letras e números.

### Sessão

A sessão possui atualização com o uso, aviso próximo do vencimento e encerramento por inatividade. A tela é protegida contra iframe e verifica permissões antes de abrir módulos.

O bloqueio progressivo de login é centralizado em `nucleo/sessao.js`.
Tentativas incorretas não mostram uma contagem pública de tentativas restantes.
Hashes antigos do formato `sha256i` são bloqueados no login e devem ser substituídos por uma senha nova.
Tokens aleatórios são gerados somente com a API criptográfica do navegador.

## Catalogo digital

Documentacao detalhada: `catalogo/README.md`, `catalogo/docs/COMO-USAR.md` e `catalogo/docs/ESTRUTURA-DADOS.md`.

### Fluxo

```text
catalogo/src/                 fonte oficial e fotos
        ↓ build
catalogo/dist/                catálogo/editor HTML prontos
        ↓ edição no navegador
arquivo .html baixado
        ↓ importar
catalogo/src/                 atualiza dados e fotos
        ↓ build
catalogo/dist/                versões atualizadas
```

O catálogo é composto por:

- capa;
- índice;
- categorias;
- produtos;
- fotos por produto/grupo;
- editor de categorias, produtos, preços e imagens;
- saída em HTML único para uso offline.

O catálogo pronto fica em `catalogo/dist/catalogo-chaveiro-senador.html`. O atalho `catalogo/abrir-catalogo.html` abre essa versão.

### Comandos do catalogo

No diretório `catalogo/`:

```powershell
npm install
npm run build
npm run importar -- "C:\arquivo-do-editor.html"
npm test
npm run test:e2e
```

O build não exige dependência externa além do Node 18. Os testes e2e exigem Playwright.

## API PHP

Os endpoints principais estão em `api/painel.php` e são chamados por `admin/js/nucleo/servidor.js`.

Principais ações:

| Área | Exemplos |
|---|---|
| Autenticacao | `entrar`, `sair`, `esqueci`, `redefinir`, `conferir-senha`, `minha-senha` |
| Usuarios | `usuarios` |
| Dados | `dados`, `seguranca`, `2fa` |
| Catalogo | `publicar-catalogo` |
| Conteúdo público | `faq-dicas` (leitura pública); `dados` (gravação autenticada) |
| Orcamento público | `orcamento-publico` |
| Estado | `estado` |

Toda ação sensível deve conferir sessão, perfil/permissão, CSRF e dados enviados. O código PHP não deve ser alterado para ajustes meramente visuais.

O limite de corpo para pedidos sem sessão é 64 KB; pedidos autenticados podem ter até 30 MB. Leituras públicas de FAQ, orçamento e estado não iniciam sessão. No histórico, operadores recebem apenas ontem e hoje, inclusive nas respostas de conflito.

`catalogo.php` entrega o catálogo público. `api/ip.php` fornece o endereço utilizado pelo painel.

## Dados e armazenamento

### Dados sensíveis do painel

Ficam fora da pasta pública em `chaveiro-dados/` ou no local definido pela variável de ambiente `CHAVEIRO_DADOS`.

Tipos de dados:

- banco SQLite;
- usuários e sessões;
- auditoria;
- configurações;
- entradas e saídas;
- faturamento;
- dados restaurados;
- código de instalação.

Não publique `chaveiro-dados/`, `.env`, certificados ou bancos locais.

### Dados locais do navegador

O catálogo/painel também usa armazenamento web em algumas telas:

- clientes;
- favoritos;
- orçamentos;
- rascunhos e estado temporário;
- dados migrados de versões anteriores.

As chaves mais conhecidas incluem:

- `chaveiro_clientes_v1`
- `chaveiro_orcamentos_v2`
- `chaveiro_favoritos_v1`
- `chaveiro_faq_dicas_v1`

O `localStorage` não substitui o banco de dados do servidor. Limpar dados do navegador pode remover cadastros ou rascunhos locais.

## OCR de placas

O painel usa OCR totalmente local no navegador para ler placas pela câmera.

Requisitos:

- HTTPS em publicação ou `localhost`;
- permissão de câmera;
- navegador compatível;
- arquivos em `admin/assets/ocr/`.

O OCR:

- aceita formatos antigo e Mercosul;
- exige leitura estável por três vezes;
- usa confiança mínima configurada no módulo;
- não envia imagens a serviços externos;
- pode preencher a placa na tela de nova entrada.

Arquivos principais:

- `admin/js/nucleo/ocr-placa.js`
- `admin/js/nucleo/regras-estacionamento.js`
- `admin/assets/ocr/`
- `testes/ocr-placa.test.js`
- `testes/ocr-browser.html`

## SEO e publicação

### Recursos presentes

- títulos específicos por página;
- descrições e palavras-chave compatíveis com buscas locais;
- sitemap em `sitemap.xml`;
- `robots.txt`;
- Open Graph e favicon em páginas públicas;
- arquivos WebP para imagens principais;
- links internos entre serviços, cidades e contato;
- estrutura semântica com `header`, `main`, `section`, `article` e `footer`;
- páginas públicas no tema verde/amarelo existente.

O termo institucional e a identidade da página principal devem ser preservados. A frase pública de identificação é **Chaveiro em Santo André**.

### Publicar

1. Execute `npm install` e `npm run build`.
2. Envie os arquivos do site por FTP/Git para o servidor.
3. Configure PHP 8 e HTTPS.
4. Mantém `chaveiro-dados/` fora da pasta pública.
5. Defina `CHAVEIRO_DADOS` se o diretório padrão não puder ser usado.
6. Faça cópia do banco e das configurações.
7. Configure e-mail de alerta somente em `chaveiro-dados/email-alerta.txt`, quando autorizado pelo dono.
8. Teste login, sessão, 2FA, catálogo, orçamentos, impressão e recuperação.

Não envie ZIPs, `_backup*`, `.env`, bancos locais ou `node_modules` para a hospedagem.

## Testes

### Build

```powershell
npm run build
```

### OCR

```powershell
npm run test:ocr
```

Testa:

- placa antiga;
- placa Mercosul;
- confiança mínima;
- extração de texto;
- estabilidade por leituras consecutivas;
- imagens sintéticas.

### FAQ e dicas

```powershell
node testes/faq-dicas.test.js
```

Valida o formato de categorias, itens e referências antes de publicar conteúdo.

No navegador:

```text
http://127.0.0.1:4177/testes/ocr-browser.html
```

### Python

Há testes e2e para segurança e recursos do painel:

```text
testes/painel.e2e.py
testes/servidor.e2e.py
testes/recursos.e2e.py
testes/senha.e2e.py
testes/2fa.e2e.py
testes/corrida.e2e.py
testes/medios.e2e.py
```

Execute com o ambiente Python/Pytest configurado pelo responsável pelo projeto. Esses testes não devem ser usados contra dados reais sem autorização.

### Catalogo

```powershell
cd catalogo
npm install
npm test
npx playwright install chromium
npm run test:e2e
```

Os testes garantem leitura dos dados, fidelidade do build, ida e volta do editor/importação e comportamento no navegador.

## Segurança e operação

As regras completas estão em `SEGURANCA.md` e devem ser respeitadas antes de qualquer alteração.

Resumo obrigatório:

- nunca publicar senha, chave, token ou certificado;
- dados sensíveis ficam em `chaveiro-dados/`;
- validar entradas no servidor;
- recalcular valores no servidor;
- escapar saída externa;
- usar CSRF em ações que alteram dados;
- impedir login por tentativa excessiva;
- manter senha com 12 caracteres ou mais;
- não aceitar um fallback com `Math.random()` para tokens;
- não usar formatos de senha antigos fracos no login;
- não contar tentativas de login em dois limitadores diferentes;
- não informar ao usuário quantas tentativas restam;
- ativar 2FA no servidor;
- não registrar senha ou dado pessoal em log;
- não alterar backend ou PHP para ajustes visuais;
- não excluir dados automaticamente;
- não enviar ZIP ou backup para a hospedagem.

Em caso de vazamento:

1. bloquear acessos e trocar senhas;
2. guardar cópia das provas em `chaveiro-dados/`;
3. identificar quais dados foram expostos;
4. avaliar comunicação à ANPD e aos titulares;
5. registrar o incidente por cinco anos;
6. restaurar uma cópia íntegra e corrigir a causa.

Somente o dono configura DNS, HTTPS, cabeçalhos de servidor, e-mail de alerta, 2FA e cópia externa da chave de backup.

## Backup e restauracao

Para uma instalação publicada:

1. faça cópia externa de `chaveiro-dados/`;
2. mantenha backup de banco, configurações e arquivos públicos;
3. guarde a chave de backup fora da hospedagem;
4. não nomeie backups de forma que sejam enviados à pasta pública;
5. teste restore em ambiente isolado antes de depender dele.

Existe `ferramentas/restaurar-backup.php` para restauração assistida. Executar restauração real exige confirmação do dono e não deve ser feito no ambiente compartilhado sem validação.

Backups existentes no diretório local, como ZIP de auditoria ou de versão completa, estão fora da pasta pública e não fazem parte do código-fonte a ser publicado.

## Arquivos gerados

Não edite manualmente os seguintes arquivos:

| Arquivo | Origem |
|---|---|
| `assets/css/site.min.css` | `assets/css/site.css` |
| `assets/js/site.min.js` | `assets/js/site.js` |
| `assets/css/tailwind.min.css` | HTML/JS/configuração Tailwind |
| `catalogo/dist/*` | `catalogo/src/` e `catalogo/editor/` |
| `admin/assets/ocr/*` | dependências NPM |
| `graft/*` | Trail |

Edite a fonte e execute o build correspondente.

## Convenções de manutencao

- faça mudanças pequenas e separadas;
- preserve o visual, as cores e as animações existentes;
- não altere telefone, endereço, links e nomes de arquivos sem solicitação;
- não substitua o design atual por um novo;
- mantenha textos públicos e SEO existentes;
- use classes Tailwind existentes ou gere a lista compilada após adicionar classes;
- mantenha ícones locais e a família visual do projeto;
- não use conteúdo externo novo para substituir assets locais;
- preserve acessibilidade: foco visível, texto alternativo, rótulos e navegação por teclado;
- atualize cache-busting em CSS/JS quando necessário;
- registre alterações em arquivos relacionados;
- rode o menor teste que cobre a alteração;
- não inclua artefatos temporários no commit.

### CSS

- `assets/css/site.css`: identidade, componentes e responsividade do site público.
- `assets/css/nova.css`: refinamentos da experiência principal.
- `assets/css/orcamento.css`: impressão e página de orçamento.
- `assets/css/fonte.css`: carregamento das fontes locais.
- `assets/css/tailwind.min.css`: utilitários gerados.
- `admin/css/admin.css`: somente painel administrativo.
- `admin/css/acesso-verde.css`: tela de login e estados relacionados ao acesso.

### JavaScript

- `assets/js/site.js`: comportamento compartilhado das páginas públicas.
- `assets/js/nova.js`: animações e comportamento da página principal.
- `assets/js/orcamento.js`: leitura e impressão de orçamento.
- `admin/js/`: módulos do painel.
- `catalogo/`: editor e visualização standalone.

## Solucao de problemas

### A pagina não abre localmente

- confirme Python instalado;
- confira se a porta `4177` está livre;
- execute `python -m http.server 4177 --bind 127.0.0.1`;
- tente abrir o endereço completo do HTML.

### Tailwind não mostra uma classe nova

1. adicione o arquivo ou a classe usada em `ferramentas/tailwind.config.js`;
2. execute `npm run build`;
3. recarregue sem cache.

### CSS antigo continua aparecendo

Atualize a versão de cache do `<link>` correspondente em `assets/css/site.min.css` e confirme que `npm run build` foi executado.

### OCR não funciona

- use HTTPS ou `localhost`;
- confirme permissão de câmera;
- confirme que `admin/assets/ocr/` existe;
- execute `npm run build`;
- abra `testes/ocr-browser.html`.

### Painel não inicia

- confirme PHP 8;
- confirme extensão SQLite/PDO;
- confira permissões da pasta de dados;
- não exponha o banco na raiz pública;
- utilize cópia limpa para testar restauração.

### Catálogo aparece vazio

- não abra `catalogo/src/modelo-catalogo.html` diretamente;
- use `catalogo/dist/catalogo-chaveiro-senador.html`;
- ou abra `catalogo/abrir-catalogo.html`;
- execute `npm run build` dentro de `catalogo/` se os arquivos em `dist/` estiverem desatualizados.

## Estado do repositório

- `node_modules/` é uma instalação local e pode ser recriada.
- arquivos em `_backup*/` e `backup-*.zip` são cópias históricas, não fonte ativa.
- `graft/` é o mapa técnico gerado e ignorado pelo Git.
- `Claude outputs/` contém arquivos auxiliares temporários e está ignorado.
- o diretório `chaveiro-dados/` deve existir fora da raiz pública em produção.
