# Recuperação de acesso e ataques ao painel

Escrito em 21/12/2026 a partir da leitura do código (api/painel.php e admin/js). Nada foi testado com o painel no ar.

## 1. Perdi a senha

**Painel no servidor (hospedagem com PHP)**
1. Na tela de login, clique em "Esqueci a senha" e informe o usuário administrador.
2. O servidor cria o arquivo `chaveiro-dados/codigo-recuperacao.txt` (código de 16 caracteres, vale 30 minutos, 5 tentativas).
3. Abra esse arquivo pelo gerenciador de arquivos da hospedagem, digite o código e escolha uma senha nova (12+ caracteres, letras e números).
4. A recuperação também apaga o 2FA do administrador: depois cadastre o celular de novo.
Quem não tem acesso à hospedagem não consegue ler o código. Por isso a conta da hospedagem precisa ter senha forte e 2FA.

**Painel local (só no seu computador)**
Os dados ficam no navegador. A recuperação usa o código de recuperação mostrado no primeiro acesso. Se o código foi perdido e o navegador foi limpo, os dados somem. Faça o backup toda semana (Configurações > Backup).

## 2. Perdi o painel inteiro (hospedagem apagada, computador novo)
- O código do painel está no GitHub (`3 - ENVIAR PRO GITHUB.bat`). Baixe de novo e publique.
- Os dados (pátio, histórico, usuários, catálogo, FAQ, despesas) ficam em `chaveiro-dados/`, que NÃO vai ao GitHub. Existe cópia cifrada diária em `painel-AAAA-MM-DD.cifrado` (guarda 14 dias).
- Para abrir essas cópias é preciso o arquivo `chave-backup.bin`. Sem ele a cópia não abre. Guarde uma cópia dele FORA da hospedagem (pendrive ou cofre de senhas).
- Também baixe o backup do painel (Configurações > Backup) e guarde fora do computador.

## 3. Se um hacker tentar invadir (o que o código já faz)
- Senha errada várias vezes bloqueia o IP e o usuário por um tempo.
- 2FA (celular) para administrador.
- Toda gravação exige o cabeçalho do próprio painel e a mesma origem do site; outro site não consegue enviar pedidos.
- O servidor confere as permissões em cada rota; operador não vira administrador pelo navegador.
- Banco com consultas preparadas (sem injeção de SQL); textos escapados na tela.
- Auditoria com cadeia de hash: apagar ou editar um registro antigo quebra a cadeia.
- O código de recuperação só existe quando alguém o pede e expira em 30 minutos.

## 4. Falhas encontradas e corrigidas hoje
| Falha | Correção |
|---|---|
| Um administrador podia remover, rebaixar ou desativar outro sem senha | O servidor agora exige a senha de quem faz a ação (falha gera registro na auditoria) |
| Corrigir placa de um veículo já lançado sem controle forte | Só administrador, com a senha dele, conferida no servidor e registrada na auditoria |
| Servidor não garantia ao menos 1 administrador ativo | Recusa a alteração que deixaria zero administradores |
| Catálogo aberto direto pelas pastas do projeto, sem proteção | `catalogo/.htaccess`: só `dist/` abre; `dist/.htaccess` e `catalogo.php` com política que impede o catálogo de acessar o painel ou a rede |

## 5. Ainda depende de você (fora do código)
- 2FA e senha forte na conta da hospedagem, do Cloudflare e do GitHub.
- Guardar `chave-backup.bin` fora da hospedagem.
- Aplicar o roteiro `docs/CLOUDFLARE-BLINDAGEM.md`.
- Testar tudo no ar: `docs/PENDENTE-QUANDO-O-SITE-ESTIVER-NO-AR.md`.
- Remover o atalho `admin/admin` do desenvolvimento antes de publicar o painel.
