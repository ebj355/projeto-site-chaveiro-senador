# Chaveiro Senador - Painel Administrativo

Projeto estático do site institucional e da área administrativa do Chaveiro Senador.

## Como executar

Os arquivos podem ser publicados em hospedagem estática ou executados localmente.

No Windows, dê duplo clique em `abrir-site-local.bat`. Ele inicia o servidor local
e abre o site no Google Chrome (ou no navegador padrão, se o Chrome não estiver
instalado). Para parar o servidor, feche a janela minimizada do servidor.

Também é possível iniciar manualmente:

```powershell
cd "D:\Copia de Arquivos importantes\Projetos Ti\Chaveiro em Santo André _ Chaveiro Senador - Serviços Residenciais e Automotivos"
python -m http.server 4177
```

Acesse:

- Site: `http://127.0.0.1:4177/chaveiro-em-santo-andre.html`
- Painel: `http://127.0.0.1:4177/admin/index.html`

Credencial padrão inicial:

- Usuário: `admin`
- Senha: `admin`

A senha padrão deve ser alterada no primeiro uso.

## Área administrativa

### Pátio e leitura OCR

Na Nova entrada, **Ler placa pela câmera** usa OCR local no navegador. Após três leituras válidas e consistentes com confiança mínima de 70%, o sistema preenche a placa e registra a entrada com o horário atual. A câmera exige permissão e o painel precisa ser aberto por HTTPS ou `localhost`; imagens não são enviadas a serviços externos.

Rode `npm run build` para copiar o worker, os arquivos WebAssembly e o modelo de idioma para `admin/assets/ocr/`. `npm run test:ocr` verifica placas antigas e Mercosul com imagens sintéticas, além da confiança e estabilidade das leituras. Com o servidor local ligado, `http://127.0.0.1:4177/testes/ocr-browser.html` valida também o worker, o modelo e o OCR no navegador.

### Catálogo

A aba `#catalogo` permite abrir o catálogo existente em HTML, editar categorias e produtos, alterar nomes, descrições, preços e fotos, reorganizar itens e gerar um novo catálogo atualizado.

Arquivos principais:

- `admin/index.html`
- `admin/js/telas/catalogo.js`
- `admin/css/admin.css`
- `catalogo/dist/catalogo-chaveiro-senador-corrigido.html`

### Orçamentos

A aba `#orcamentos` possui:

- Cadastro, edição e exclusão de clientes.
- Busca de clientes por nome ou telefone.
- Favoritos de clientes e produtos.
- Assistente de orçamento em quatro etapas.
- Galeria integrada ao catálogo, em grade compacta de cinco itens por linha em telas grandes, com fotos reduzidas e busca por categoria, grupo ou item.
- Orçamentos para clientes cadastrados ou clientes avulsos; o cliente avulso só entra na lista de clientes se essa opção for marcada.
- Quantidade e preço editáveis para cada item.
- Itens extras fora do catálogo.
- Observações e validade.
- Revisão, salvamento, duplicação, exclusão e impressão/PDF.

Arquivos principais:

- `admin/index.html`
- `admin/js/telas/orcamentos.js`
- `admin/css/admin.css`

Os dados de clientes, favoritos e orçamentos ficam separados do catálogo no `localStorage` do navegador:

- `chaveiro_clientes_v1`
- `chaveiro_orcamentos_v2`
- `chaveiro_favoritos_v1`

## Auditoria

A auditoria usa registros encadeados por hash. O painel permite:

- Consultar por período, usuário e ação.
- Ver a gravidade dos eventos.
- Verificar integridade da cadeia.
- Exportar os registros em CSV.

Arquivos principais:

- `admin/js/nucleo/auditoria.js`
- `admin/js/nucleo/limitador.js`
- `admin/js/telas/auditoria.js`

No modo estático, os dados ficam no navegador. Para implantação real em servidor, foram incluídos:

- `backend/schema-chaveiro.sql`
- `backend/includes/seguranca-servidor.php`

O backend PHP usa tabelas MySQL com gatilhos que impedem UPDATE e DELETE no log. A chave HMAC deve ser definida fora do repositório por variáveis ou arquivo protegido.

## Segurança

O painel possui:

- Controle de sessão e perfil.
- Bloqueio progressivo de login por usuário.
- Limite de ações sensíveis.
- Auditoria encadeada por hash.
- CSP no `admin/index.html`.

O modo local é adequado para operação controlada no mesmo computador. A aplicação não elimina riscos de quem possui acesso físico ao navegador e às ferramentas de desenvolvedor; o banco com permissões mínimas deve ser usado em produção.

## Compilar CSS e JavaScript

```powershell
npm install
npm run build
```
