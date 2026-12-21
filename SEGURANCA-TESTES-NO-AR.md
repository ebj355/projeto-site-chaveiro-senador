# Testes de segurança para fazer com o site no ar

Lista criada em 15/12/2026, depois da auditoria. Tudo aqui depende do servidor (hospedagem, Cloudflare, PHP) e não dá para provar só lendo o código. Marque cada item quando testar.

## Já feito (15/12/2026, no código)
- Nenhuma senha ou chave no código nem no histórico do git (32 commits conferidos).
- `npm audit` (produção): 0 vulnerabilidades.
- `.htaccess`: pastas `servidor`, `scripts` e `docs` passaram a dar 404.
- `contato.php`: apaga controles de visitantes com mais de 1 hora.
- CSP também em `404.html`, `500.html`, `offline.html` e `index.html`.
- Aviso de privacidade no formulário de contato e página `politica-de-privacidade.html`.

## 1. O servidor respeita o `.htaccess`? (todos devem dar 403 ou 404)
- [ ] `/chaveiro-dados/contato-config.php`
- [ ] `/.git/config`
- [ ] `/README.md` e `/SEGURANCA.md`
- [ ] `/servidor/servidor.js` e `/servidor/banco/001-esquema-inicial.sql`
- [ ] `/ferramentas/restaurar-backup.php` e `/ferramentas/build.mjs`
- [ ] `/package.json`, `/package-lock.json`, `/_headers`
- [ ] `/_backup-seo-1412/` e `/Claude outputs/`
- [ ] `/docs/palavras-chave-seo.json`
- [ ] `/admin/` abre, mas sem login não mostra dado nenhum
- Se algum abrir: a hospedagem ignora o `.htaccess`. Falar com o suporte ou bloquear no painel dela.

## 2. HTTPS e cabeçalhos
- [ ] `http://` e `www.` redirecionam para `https://chaveirosenador.com.br`
- [ ] Testar em securityheaders.com: HSTS, nosniff, Referrer-Policy, Permissions-Policy, frame-ancestors
- [ ] Confirmar que o módulo `mod_headers` está ligado (sem ele nenhum cabeçalho do `.htaccess` vale)
- [ ] HSTS usa `includeSubDomains`: conferir que todo subdomínio tem HTTPS
- [ ] Abrir as páginas principais com o console do navegador (F12) e ver se a CSP bloqueou algo (erro vermelho)
- [ ] Cloudflare: HTTPS "Full (strict)", Always Use HTTPS ligado

## 3. Painel (`/admin/` e `api/painel.php`)
- [ ] A pasta de dados (`chaveiro-dados` ou a indicada em `CHAVEIRO_DADOS`) fica **fora** da pasta pública
- [ ] `painel.sqlite`, `chave-registro.bin` e as cópias `.cifrado` não abrem pelo navegador
- [ ] Permissões: pasta 0700 e arquivos 0600
- [ ] No primeiro acesso, criar o administrador logo (o código de instalação fica em `codigo-instalacao.txt`) e conferir que o arquivo foi apagado
- [ ] Ligar o autenticador (TOTP) em **todos** os administradores
- [ ] Cookie `chaveiro_painel` com Secure, HttpOnly e SameSite=Strict (F12 > Aplicativo > Cookies)
- [ ] Errar a senha 5 vezes e ver o bloqueio; testar também "Esqueci a senha"
- [ ] Sem login, abrir `/api/painel.php?acao=usuarios` e ver erro 401
- [ ] Clicar em **Sair** e ver que clientes e orçamentos somem do navegador (F12 > Aplicativo > Armazenamento local)
- [ ] Fazer uma cópia diária, abrir com `ferramentas/restaurar-backup.php` no terminal e guardar a chave de cópia fora do servidor
- [ ] `liberar-acesso.txt`: só criar em emergência e conferir que é apagado

## 4. Contato (`contato.php`)
- [ ] Botões Ligar e WhatsApp funcionam em todas as páginas
- [ ] Mais de 30 cliques em 10 minutos devolvem erro 429
- [ ] A pasta `limite-contato/` é criada e a limpeza apaga arquivos antigos
- [ ] Formulário de São Bernardo: digitar `<script>alert(1)</script>` em todos os campos. Deve abrir o e-mail com o texto puro, sem executar nada
- [ ] Atrás do Cloudflare, o IP registrado é o do visitante (arquivo `api/ip.php`; faixas conferidas em 12/12/2026, reconferir de tempos em tempos)

## 5. PHP e hospedagem
- [ ] `display_errors` desligado e `expose_php` desligado
- [ ] Erro de PHP não aparece na tela (provocar um erro e ver a página 500 simples)
- [ ] Logs de erro fora da pasta pública
- [ ] Versão do PHP ainda recebe correções de segurança
- [ ] Extensões `pdo_sqlite` e `openssl` ligadas
- [ ] Adotar WAF e limite de tentativas no Cloudflare (Security > WAF) para `/api/painel.php` e `/contato.php`

## 6. Envio para a hospedagem
- [ ] Não enviar: `_backup*`, `Claude outputs`, `graft`, `.git`, `.githooks`, `.github`, ZIPs, `.tgz`, `.env`, `chaveiro-dados`
- [ ] Depois de enviar, listar a pasta no servidor e conferir isso
- [ ] Repositório do GitHub é **público**: ligar o "secret scanning" e pensar em deixá-lo privado

## 7. Ainda para auditar no código (não depende do servidor)
- [ ] Ler os mais de 40 `innerHTML` de `admin/js/telas/` e ver se todo dado de cliente passa por `esc()`
- [ ] Ler as rotas de dados do painel para IDOR (um usuário ver dado que não é dele) e conferir a exclusão de dados do cliente (LGPD)
- [ ] Rodar `npm audit` de novo a cada atualização de pacote

## 8. Antes de divulgar
- [ ] Confirmar com a loja o texto da política de privacidade (placa e modelo do carro, exclusão dos dados)
- [ ] `og-image.jpg` não existe (aparece nas redes sociais sem imagem)
- [ ] O painel ainda aponta para `orcamento.html`, que foi apagado
- [ ] Repetir esta lista depois de qualquer mudança em login, permissões ou hospedagem

Lista de pendências mantida em [docs/PENDENTE-QUANDO-O-SITE-ESTIVER-NO-AR.md](docs/PENDENTE-QUANDO-O-SITE-ESTIVER-NO-AR.md).
