# Documentação do site (chaveirosenador.com.br)

Atualizada em 17/12/2026. Detalhes do painel, banco e testes: `PARA-DESENVOLVER.md`.

## Onde está cada coisa
| Item | Local |
|---|---|
| Páginas públicas | `*.html` na raiz |
| Estilos | `assets/css/` (`justificado.css` carrega os ajustes finais; `servico.css` = classe `.sv`) |
| Scripts | `assets/js/` |
| Imagens (WebP) | `imagens/` |
| Painel | `admin/` e `api/painel.php` |
| Formulário de contato | `contato.php` |
| Redirecionamentos e segurança | `.htaccess` |
| Segredos e banco | `chaveiro-dados/` (nunca vai para o GitHub) |

## Para o Google
- `robots.txt` libera o site, bloqueia `/admin/` e `/api/` e aponta o sitemap.
- `sitemap.xml`: uma entrada por página indexável. Página nova precisa entrar nele.
- Cada página tem `title`, `description`, `canonical`, um `h1` e dados estruturados (JSON-LD).
- `404.html`, `500.html`, `creditos-fotos.html` e `index.html` (redireciona) ficam fora do índice.

## Criar página nova
1. Copie uma página parecida.
2. Troque `title`, `description`, `canonical`, `og:*`, JSON-LD, `h1`, textos e imagens (WebP, com `alt`, `width` e `height`).
3. Inclua no `sitemap.xml` e crie ao menos um link para ela em outra página.

## Depois de publicar
1. Google Search Console: adicionar o domínio e enviar `sitemap.xml`.
2. Perfil da Empresa no Google: mesmo nome, endereço, telefone e horário do site.
3. `SEGURANCA.md` vale para qualquer mudança.

## Imagens
Fotos do Wikimedia Commons exigem o crédito em `creditos-fotos.html`.

## Páginas
| Arquivo | Título |
|---|---|
| `404.html` | Página não encontrada - Chaveiro e Carimbos Senador |
| `500.html` | Algo deu errado - Chaveiro e Carimbos Senador |
| `abertura-de-cofres-santo-andre.html` | Abertura de Cofres em Santo André - Chaveiro Senador |
| `abertura-de-portas-santo-andre.html` | Abertura de Portas em Santo André - Chaveiro Senador |
| `abertura-de-veiculos-santo-andre.html` | Abertura de Veículos em Santo André - Chaveiro Senador |
| `afiacao-de-faca-santo-andre.html` | Afiação de Faca e Tesoura em Santo André - Chaveiro Senador |
| `cadeados-e-baterias-santo-andre.html` | Cadeados e Baterias para Chave em Santo André - Senador |
| `carimbos-santo-andre.html` | Carimbos em Santo André - Chaveiro e Carimbos Senador |
| `chave-canivete-santo-andre.html` | Chave Canivete em Santo André - Chaveiro Senador |
| `chave-codificada-caoa-chery-santo-andre.html` | Chave Codificada CAOA Chery em Santo André - Chaveiro e Carimbos Senador |
| `chave-codificada-chevrolet-santo-andre.html` | Chave codificada Chevrolet em Santo André - Chaveiro e Carimbos Senador |
| `chave-codificada-citroen-santo-andre.html` | Chave codificada Citroën em Santo André - Chaveiro e Carimbos Senador |
| `chave-codificada-fiat-santo-andre.html` | Chave codificada Fiat em Santo André - Chaveiro e Carimbos Senador |
| `chave-codificada-ford-santo-andre.html` | Chave codificada Ford em Santo André - Chaveiro e Carimbos Senador |
| `chave-codificada-honda-santo-andre.html` | Chave codificada Honda em Santo André - Chaveiro e Carimbos Senador |
| `chave-codificada-hyundai-santo-andre.html` | Chave codificada Hyundai em Santo André - Chaveiro e Carimbos Senador |
| `chave-codificada-jeep-santo-andre.html` | Chave codificada Jeep em Santo André - Chaveiro e Carimbos Senador |
| `chave-codificada-kia-santo-andre.html` | Chave codificada Kia em Santo André - Chaveiro e Carimbos Senador |
| `chave-codificada-land-rover-santo-andre.html` | Chave codificada Land Rover em Santo André - Chaveiro e Carimbos Senador |
| `chave-codificada-mitsubishi-santo-andre.html` | Chave codificada Mitsubishi em Santo André - Chaveiro e Carimbos Senador |
| `chave-codificada-nissan-santo-andre.html` | Chave codificada Nissan em Santo André - Chaveiro e Carimbos Senador |
| `chave-codificada-peugeot-santo-andre.html` | Chave codificada Peugeot em Santo André - Chaveiro e Carimbos Senador |
| `chave-codificada-renault-santo-andre.html` | Chave codificada Renault em Santo André - Chaveiro e Carimbos Senador |
| `chave-codificada-santo-andre.html` | Chave Codificada em Santo André - Chaveiro Senador |
| `chave-codificada-suzuki-santo-andre.html` | Chave codificada Suzuki em Santo André - Chaveiro e Carimbos Senador |
| `chave-codificada-toyota-santo-andre.html` | Chave codificada Toyota em Santo André - Chaveiro e Carimbos Senador |
| `chave-codificada-troller-jac-iveco-santo-andre.html` | Chave codificada Troller, JAC e Iveco em Santo André - Chaveiro e Carimbos Senador |
| `chave-codificada-volkswagen-santo-andre.html` | Chave codificada Volkswagen em Santo André - Chaveiro e Carimbos Senador |
| `chave-codificada-volvo-santo-andre.html` | Chave codificada Volvo em Santo André - Chaveiro e Carimbos Senador |
| `chave-de-moto-santo-andre.html` | Chave de Moto em Santo André - Chaveiro Senador |
| `chave-de-presenca-santo-andre.html` | Chave de Presença (Keyless) em Santo André - Chaveiro Senador |
| `chave-perdida-de-carro-santo-andre.html` | Perdi a Chave do Carro em Santo André - Chaveiro Senador |
| `chave-quebrou-porta-travou-santo-andre.html` | Chave Quebrou ou Porta Travou? O Que Fazer - Santo André |
| `chaveiro-automotivo-santo-andre.html` | Chaveiro Automotivo em Santo André - Chaveiro Senador |
| `chaveiro-bangu-santo-andre.html` | Chaveiro em Bangu, Santo André - Chaveiro Senador |
| `chaveiro-campestre-santo-andre.html` | Chaveiro no Campestre, Santo André - Chaveiro Senador |
| `chaveiro-casa-branca-santo-andre.html` | Chaveiro na Casa Branca, Santo André - Chaveiro Senador |
| `chaveiro-cata-preta-santo-andre.html` | Chaveiro na Cata Preta, Santo André - Chaveiro Senador |
| `chaveiro-centreville-santo-andre.html` | Chaveiro em Centreville, Santo André - Chaveiro Senador |
| `chaveiro-centro-santo-andre.html` | Chaveiro no Centro, Santo André - Chaveiro Senador |
| `chaveiro-cidade-recreio-da-borda-do-campo-santo-andre.html` | Chaveiro na Cidade Recreio da Borda do Campo, Santo André - Chaveiro Senador |
| `chaveiro-cidade-sao-jorge-santo-andre.html` | Chaveiro na Cidade São Jorge, Santo André - Chaveiro Senador |
| `chaveiro-condominio-maracana-santo-andre.html` | Chaveiro no Condomínio Maracanã, Santo André - Chaveiro Senador |
| `chaveiro-em-santo-andre.html` | Chaveiro em Santo André - Chaveiro e Carimbos Senador |
| `chaveiro-jardim-aclimacao-santo-andre.html` | Chaveiro no Jardim Aclimação, Santo André - Chaveiro Senador |
| `chaveiro-jardim-alvorada-santo-andre.html` | Chaveiro no Jardim Alvorada, Santo André - Chaveiro Senador |
| `chaveiro-jardim-alzira-franco-santo-andre.html` | Chaveiro no Jardim Alzira Franco, Santo André - Chaveiro Senador |
| `chaveiro-jardim-ana-maria-santo-andre.html` | Chaveiro no Jardim Ana Maria, Santo André - Chaveiro Senador |
| `chaveiro-jardim-bela-vista-santo-andre.html` | Chaveiro no Jardim Bela Vista, Santo André - Chaveiro Senador |
| `chaveiro-jardim-bom-pastor-santo-andre.html` | Chaveiro no Jardim Bom Pastor, Santo André - Chaveiro Senador |
| `chaveiro-jardim-cristiane-santo-andre.html` | Chaveiro no Jardim Cristiane, Santo André - Chaveiro Senador |
| `chaveiro-jardim-das-maravilhas-santo-andre.html` | Chaveiro no Jardim das Maravilhas, Santo André - Chaveiro Senador |
| `chaveiro-jardim-do-estadio-santo-andre.html` | Chaveiro no Jardim do Estádio, Santo André - Chaveiro Senador |
| `chaveiro-jardim-guarara-santo-andre.html` | Chaveiro no Jardim Guarará, Santo André - Chaveiro Senador |
| `chaveiro-jardim-ipanema-santo-andre.html` | Chaveiro no Jardim Ipanema, Santo André - Chaveiro Senador |
| `chaveiro-jardim-irene-santo-andre.html` | Chaveiro no Jardim Irene, Santo André - Chaveiro Senador |
| `chaveiro-jardim-itapoan-santo-andre.html` | Chaveiro no Jardim Itapoan, Santo André - Chaveiro Senador |
| `chaveiro-jardim-jamaica-santo-andre.html` | Chaveiro no Jardim Jamaica, Santo André - Chaveiro Senador |
| `chaveiro-jardim-las-vegas-santo-andre.html` | Chaveiro no Jardim Las Vegas, Santo André - Chaveiro Senador |
| `chaveiro-jardim-marek-santo-andre.html` | Chaveiro no Jardim Marek, Santo André - Chaveiro Senador |
| `chaveiro-jardim-milena-santo-andre.html` | Chaveiro no Jardim Milena, Santo André - Chaveiro Senador |
| `chaveiro-jardim-ocara-santo-andre.html` | Chaveiro no Jardim Ocara, Santo André - Chaveiro Senador |
| `chaveiro-jardim-oriental-santo-andre.html` | Chaveiro no Jardim Oriental, Santo André - Chaveiro Senador |
| `chaveiro-jardim-paraiso-santo-andre.html` | Chaveiro no Jardim Paraíso, Santo André - Chaveiro Senador |
| `chaveiro-jardim-rina-santo-andre.html` | Chaveiro no Jardim Rina, Santo André - Chaveiro Senador |
| `chaveiro-jardim-riviera-santo-andre.html` | Chaveiro no Jardim Riviera, Santo André - Chaveiro Senador |
| `chaveiro-jardim-santa-cristina-santo-andre.html` | Chaveiro no Jardim Santa Cristina, Santo André - Chaveiro Senador |
| `chaveiro-jardim-santo-alberto-santo-andre.html` | Chaveiro no Jardim Santo Alberto, Santo André - Chaveiro Senador |
| `chaveiro-jardim-santo-andre-santo-andre.html` | Chaveiro no Jardim Santo André, Santo André - Chaveiro Senador |
| `chaveiro-jardim-santo-andre.html` | Chaveiro no Bairro Jardim, Santo André - Chaveiro Senador |
| `chaveiro-jardim-santo-antonio-santo-andre.html` | Chaveiro no Jardim Santo Antônio, Santo André - Chaveiro Senador |
| `chaveiro-jardim-stella-santo-andre.html` | Chaveiro no Jardim Stella, Santo André - Chaveiro Senador |
| `chaveiro-jardim-telles-de-menezes-santo-andre.html` | Chaveiro no Jardim Telles de Menezes, Santo André - Chaveiro Senador |
| `chaveiro-jardim-utinga-santo-andre.html` | Chaveiro no Jardim Utinga, Santo André - Chaveiro Senador |
| `chaveiro-jardim-vila-rica-santo-andre.html` | Chaveiro no Jardim Vila Rica, Santo André - Chaveiro Senador |
| `chaveiro-para-empresas-santo-andre.html` | Chaveiro para Empresas e Condomínios em Santo André - Senador |
| `chaveiro-paraiso-santo-andre.html` | Chaveiro no Paraíso, Santo André - Chaveiro Senador |
| `chaveiro-paranapiacaba-santo-andre.html` | Chaveiro em Paranapiacaba, Santo André - Chaveiro Senador |
| `chaveiro-parque-bandeirante-santo-andre.html` | Chaveiro no Parque Bandeirante, Santo André - Chaveiro Senador |
| `chaveiro-parque-capuava-santo-andre.html` | Chaveiro no Parque Capuava, Santo André - Chaveiro Senador |
| `chaveiro-parque-das-nacoes-santo-andre.html` | Chaveiro no Parque das Nações, Santo André - Chaveiro Senador |
| `chaveiro-parque-erasmo-assuncao-santo-andre.html` | Chaveiro no Parque Erasmo Assunção, Santo André - Chaveiro Senador |
| `chaveiro-parque-gerassi-santo-andre.html` | Chaveiro no Parque Gerassi, Santo André - Chaveiro Senador |
| `chaveiro-parque-industriario-santo-andre.html` | Chaveiro no Parque Industriário, Santo André - Chaveiro Senador |
| `chaveiro-parque-jacatuba-santo-andre.html` | Chaveiro no Parque Jaçatuba, Santo André - Chaveiro Senador |
| `chaveiro-parque-joao-ramalho-santo-andre.html` | Chaveiro no Parque João Ramalho, Santo André - Chaveiro Senador |
| `chaveiro-parque-marajoara-santo-andre.html` | Chaveiro no Parque Marajoara, Santo André - Chaveiro Senador |
| `chaveiro-parque-miami-santo-andre.html` | Chaveiro no Parque Miami, Santo André - Chaveiro Senador |
| `chaveiro-parque-novo-oratorio-santo-andre.html` | Chaveiro no Parque Novo Oratório, Santo André - Chaveiro Senador |
| `chaveiro-parque-oratorio-santo-andre.html` | Chaveiro no Parque Oratório, Santo André - Chaveiro Senador |
| `chaveiro-perto-de-mim-santo-andre.html` | Chaveiro Perto de Mim em Santo André - Chaveiro Senador |
| `chaveiro-pinheirinho-santo-andre.html` | Chaveiro no Pinheirinho, Santo André - Chaveiro Senador |
| `chaveiro-residencial-santo-andre.html` | Chaveiro Residencial em Santo André - Chaveiro Senador |
| `chaveiro-santa-maria-santo-andre.html` | Chaveiro em Santa Maria, Santo André - Chaveiro Senador |
| `chaveiro-santa-teresinha-santo-andre.html` | Chaveiro em Santa Teresinha, Santo André - Chaveiro Senador |
| `chaveiro-silveira-santo-andre.html` | Chaveiro no Silveira, Santo André - Chaveiro Senador |
| `chaveiro-sitio-dos-vianas-santo-andre.html` | Chaveiro no Sítio dos Vianas, Santo André - Chaveiro Senador |
| `chaveiro-utinga-santo-andre.html` | Chaveiro em Utinga, Santo André - Chaveiro Senador |
| `chaveiro-varzea-do-tamanduatei-santo-andre.html` | Chaveiro na Várzea do Tamanduateí, Santo André - Chaveiro Senador |
| `chaveiro-vila-alice-santo-andre.html` | Chaveiro na Vila Alice, Santo André - Chaveiro Senador |
| `chaveiro-vila-alpina-santo-andre.html` | Chaveiro na Vila Alpina, Santo André - Chaveiro Senador |
| `chaveiro-vila-alto-de-santo-andre-santo-andre.html` | Chaveiro na Vila Alto de Santo André, Santo André - Chaveiro Senador |
| `chaveiro-vila-alzira-santo-andre.html` | Chaveiro na Vila Alzira, Santo André - Chaveiro Senador |
| `chaveiro-vila-america-santo-andre.html` | Chaveiro na Vila América, Santo André - Chaveiro Senador |
| `chaveiro-vila-apiai-santo-andre.html` | Chaveiro na Vila Apiaí, Santo André - Chaveiro Senador |
| `chaveiro-vila-aquilino-santo-andre.html` | Chaveiro na Vila Aquilino, Santo André - Chaveiro Senador |
| `chaveiro-vila-assuncao-santo-andre.html` | Chaveiro na Vila Assunção, Santo André - Chaveiro Senador |
| `chaveiro-vila-bastos-santo-andre.html` | Chaveiro na Vila Bastos, Santo André - Chaveiro Senador |
| `chaveiro-vila-bela-vista-santo-andre.html` | Chaveiro na Vila Bela Vista, Santo André - Chaveiro Senador |
| `chaveiro-vila-boa-vista-santo-andre.html` | Chaveiro na Vila Boa Vista, Santo André - Chaveiro Senador |
| `chaveiro-vila-camilopolis-santo-andre.html` | Chaveiro na Vila Camilópolis, Santo André - Chaveiro Senador |
| `chaveiro-vila-cecilia-maria-santo-andre.html` | Chaveiro na Vila Cecília Maria, Santo André - Chaveiro Senador |
| `chaveiro-vila-clarice-santo-andre.html` | Chaveiro na Vila Clarice, Santo André - Chaveiro Senador |
| `chaveiro-vila-curuca-santo-andre.html` | Chaveiro na Vila Curuçá, Santo André - Chaveiro Senador |
| `chaveiro-vila-dora-santo-andre.html` | Chaveiro na Vila Dora, Santo André - Chaveiro Senador |
| `chaveiro-vila-eldizia-santo-andre.html` | Chaveiro na Vila Eldízia, Santo André - Chaveiro Senador |
| `chaveiro-vila-floresta-santo-andre.html` | Chaveiro na Vila Floresta, Santo André - Chaveiro Senador |
| `chaveiro-vila-francisco-matarazzo-santo-andre.html` | Chaveiro na Vila Francisco Matarazzo, Santo André - Chaveiro Senador |
| `chaveiro-vila-gilda-santo-andre.html` | Chaveiro na Vila Gilda, Santo André - Chaveiro Senador |
| `chaveiro-vila-guaraciaba-santo-andre.html` | Chaveiro na Vila Guaraciaba, Santo André - Chaveiro Senador |
| `chaveiro-vila-guarani-santo-andre.html` | Chaveiro na Vila Guarani, Santo André - Chaveiro Senador |
| `chaveiro-vila-guarara-santo-andre.html` | Chaveiro na Vila Guarará, Santo André - Chaveiro Senador |
| `chaveiro-vila-guiomar-santo-andre.html` | Chaveiro na Vila Guiomar, Santo André - Chaveiro Senador |
| `chaveiro-vila-helena-santo-andre.html` | Chaveiro na Vila Helena, Santo André - Chaveiro Senador |
| `chaveiro-vila-homero-thon-santo-andre.html` | Chaveiro na Vila Homero Thon, Santo André - Chaveiro Senador |
| `chaveiro-vila-humaita-santo-andre.html` | Chaveiro na Vila Humaitá, Santo André - Chaveiro Senador |
| `chaveiro-vila-joao-ramalho-santo-andre.html` | Chaveiro na Vila João Ramalho, Santo André - Chaveiro Senador |
| `chaveiro-vila-junqueira-santo-andre.html` | Chaveiro na Vila Junqueira, Santo André - Chaveiro Senador |
| `chaveiro-vila-leopoldina-santo-andre.html` | Chaveiro na Vila Leopoldina, Santo André - Chaveiro Senador |
| `chaveiro-vila-linda-santo-andre.html` | Chaveiro na Vila Linda, Santo André - Chaveiro Senador |
| `chaveiro-vila-lucinda-santo-andre.html` | Chaveiro na Vila Lucinda, Santo André - Chaveiro Senador |
| `chaveiro-vila-lutecia-santo-andre.html` | Chaveiro na Vila Lutécia, Santo André - Chaveiro Senador |
| `chaveiro-vila-luzita-santo-andre.html` | Chaveiro na Vila Luzita, Santo André - Chaveiro Senador |
| `chaveiro-vila-marina-santo-andre.html` | Chaveiro na Vila Marina, Santo André - Chaveiro Senador |
| `chaveiro-vila-mazzei-santo-andre.html` | Chaveiro na Vila Mazzei, Santo André - Chaveiro Senador |
| `chaveiro-vila-metalurgica-santo-andre.html` | Chaveiro na Vila Metalúrgica, Santo André - Chaveiro Senador |
| `chaveiro-vila-palmares-santo-andre.html` | Chaveiro na Vila Palmares, Santo André - Chaveiro Senador |
| `chaveiro-vila-pires-santo-andre.html` | Chaveiro na Vila Pires, Santo André - Chaveiro Senador |
| `chaveiro-vila-principe-de-gales-santo-andre.html` | Chaveiro na Vila Príncipe de Gales, Santo André - Chaveiro Senador |
| `chaveiro-vila-progresso-santo-andre.html` | Chaveiro na Vila Progresso, Santo André - Chaveiro Senador |
| `chaveiro-vila-sacadura-cabral-santo-andre.html` | Chaveiro na Vila Sacadura Cabral, Santo André - Chaveiro Senador |
| `chaveiro-vila-santa-teresa-santo-andre.html` | Chaveiro na Vila Santa Teresa, Santo André - Chaveiro Senador |
| `chaveiro-vila-sao-pedro-santo-andre.html` | Chaveiro na Vila São Pedro, Santo André - Chaveiro Senador |
| `chaveiro-vila-scarpelli-santo-andre.html` | Chaveiro na Vila Scarpelli, Santo André - Chaveiro Senador |
| `chaveiro-vila-suica-santo-andre.html` | Chaveiro na Vila Suíça, Santo André - Chaveiro Senador |
| `chaveiro-vila-tibirica-santo-andre.html` | Chaveiro na Vila Tibiriçá, Santo André - Chaveiro Senador |
| `chaveiro-vila-valparaiso-santo-andre.html` | Chaveiro na Vila Valparaíso, Santo André - Chaveiro Senador |
| `chaveiro-vila-vitoria-santo-andre.html` | Chaveiro na Vila Vitória, Santo André - Chaveiro Senador |
| `conserto-de-chave-automotiva-santo-andre.html` | Conserto de Chave de Carro em Santo André - Chaveiro Senador |
| `conserto-de-fechaduras-santo-andre.html` | Conserto de Fechaduras em Santo André - Chaveiro Senador |
| `controle-de-alarme-automotivo-santo-andre.html` | Controle de Alarme Automotivo em Santo André - Chaveiro Senador |
| `controle-de-portao-santo-andre.html` | Controle de Portão em Santo André - Venda e Codificação - Senador |
| `copia-de-chaves-santo-andre.html` | Cópia de Chaves em Santo André - Chaveiro e Carimbos Senador |
| `creditos-fotos.html` | Créditos das fotos - Chaveiro e Carimbos Senador |
| `fechadura-digital-santo-andre.html` | Fechadura Digital em Santo André - Instalação - Chaveiro Senador |
| `index.html` | Chaveiro em Santo André - Chaveiro e Carimbos Senador |
| `instalacao-de-fechadura-santo-andre.html` | Instalação de Fechadura em Santo André - Chaveiro Senador |
| `instalacao-de-olho-magico-santo-andre.html` | Instalação de Olho Mágico em Santo André - Chaveiro Senador |
| `offline.html` | Sem internet - Chaveiro e Carimbos Senador |
| `politica-de-privacidade.html` | Política de privacidade - Chaveiro e Carimbos Senador |
| `reparo-de-ignicao-santo-andre.html` | Reparo de Ignição em Santo André - Chaveiro Senador |
| `reparo-de-miolo-automotivo-santo-andre.html` | Reparo de Miolo Automotivo em Santo André - Chaveiro Senador |
| `servicos-de-chaveiro-santo-andre.html` | Serviços de Chaveiro em Santo André - Chaveiro e Carimbos Senador |
| `telefone-whatsapp-chaveiro-santo-andre.html` | Telefone e WhatsApp de Chaveiro em Santo André |
| `troca-de-segredo-santo-andre.html` | Troca de Segredo em Santo André - Chaveiro e Carimbos Senador |
