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
- (feito em 31/12/2026) Atalho `admin/admin` do desenvolvimento removido.

## 6. Ligar o aviso por e-mail e o 2FA (uma vez, antes de publicar)
- E-mail de alerta: crie o arquivo `email-alerta.txt` na pasta de dados do servidor (`chaveiro-dados/`) com só o seu e-mail numa linha, ou defina a variável `CHAVEIRO_ALERTA_EMAIL`. O painel avisa nas ações sensíveis (login de administrador, troca de senha, bloqueios).
- 2FA: no painel, em Segurança, ligue o autenticador (TOTP) em cada administrador e guarde os códigos de recuperação fora do computador.

## 7. Saber se o site caiu (monitor externo)
O painel não consegue avisar que ele mesmo saiu do ar. Use um monitor gratuito de fora (UptimeRobot ou parecido):
1. Crie uma conta com 2FA e um monitor do tipo HTTPS para a página inicial do site, a cada 5 minutos.
2. Crie um segundo monitor para `/api/painel.php?acao=estado`, que deve responder sem login.
3. Ponha o seu e-mail e o WhatsApp como destino do alerta.
4. Se avisar: abra o site; se não abrir, veja a hospedagem e o Cloudflare; se abrir mas o painel falhar, veja o item 8.

## 8. Plano de recuperação (ordem)
1. **Painel não entra:** item 1 (senha) deste arquivo; se for o código novo, devolva a cópia do `painel.php` anterior (Git).
2. **Banco com problema depois de uma atualização:** na pasta de dados há cópias `painel.sqlite.vN.bak`, feitas antes de cada mudança do esquema. Pare o site, troque `painel.sqlite` pela cópia mais recente e reabra.
3. **Hospedagem perdida ou computador novo:** item 2 deste arquivo. Ordem: subir os arquivos do Git, recolocar a pasta de dados e a `chave-backup.bin`, e restaurar o último backup criptografado pelo painel.
4. **Suspeita de invasão:** item 3 e o roteiro de vazamento do `PARA-DESENVOLVER.md`. Troque todas as senhas e confira a tela Segurança (cadeia de auditoria).
5. **Cópia externa:** a cada mês, baixe um backup pelo painel e guarde fora do computador e da hospedagem (nuvem pessoal com 2FA ou pen drive). Teste a restauração uma vez por ano.

## 9. Versão do banco
O banco guarda a própria versão (`PRAGMA user_version`; constante `VERSAO_BANCO` em `api/painel.php`). Para mudar uma tabela: some 1 em `VERSAO_BANCO`, escreva os comandos no novo passo de `migrar_banco()` e teste num PHP local. A cópia de segurança antes da mudança é automática.
