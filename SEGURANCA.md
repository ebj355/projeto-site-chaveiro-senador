# Segurança — Chaveiro Senador

## Regras que valem para qualquer mudança
- Nenhuma senha ou chave em JS, HTML, PHP versionado ou arquivo de exemplo. Segredos ficam em variáveis de ambiente ou em `chaveiro-dados/`, fora da pasta pública.
- Nunca rodar comando destrutivo (apagar dados, DROP, TRUNCATE, migração em banco real) sem confirmação do dono.
- Validar toda entrada no servidor por lista permitida; recalcular preços e totais no servidor.
- Toda saída de dado externo escapada (`textContent`, nunca `innerHTML` com dado do usuário).
- CSRF em toda ação que altera dados; login com tentativa registrada antes de conferir a senha.
- Senha com 12 caracteres ou mais, com letras e números. Vale para usuários, para a senha do Faturamento e para a senha do backup criptografado. O tamanho fica numa constante só (`MIN_SENHA` em `seguranca.js`); nenhum texto de tela escreve o número à mão.
- 2FA no admin.
- Código de recuperação (modo local): aparece na tela uma única vez, com 64 bits, e nunca é gravado em arquivo no computador. O hash só é guardado quando o administrador confirma em "Já guardei". Cada código vale uma vez.
- A recuperação de senha faz o mesmo cálculo de hash mesmo quando o usuário não existe, para o tempo de resposta não revelar quais usuários existem.
- PBKDF2-SHA256 com 600.000 iterações para novas senhas no navegador. Hashes PBKDF2 antigos ainda válidos são atualizados após login; formatos SHA-256 antigos e fracos não autenticam e exigem redefinição de senha.
- No PHP, rejeitar corpo maior que 64 KB antes de ler rotas sem sessão; pedidos autenticados têm limite de 30 MB. Rate limit e bloqueio de IP ocorrem antes da leitura do corpo.
- Não criar sessão nas leituras públicas de FAQ, orçamento público e estado. Orçamento público usa somente `?c=` com código salvo no servidor; fragmentos `#d=` não são aceitos.
- O operador vê somente o histórico de ontem e hoje. A resposta de conflito de gravação aplica o mesmo filtro. Clientes e orçamentos continuam disponíveis por serem necessários à permissão explícita de gerenciamento.
- Pagamento no histórico aceita apenas Dinheiro, Cartão ou Pix; recebimento e troco são conferidos, e a tabela de preços é limitada e validada no servidor.
- O código de recuperação do servidor tem 64 bits e a redefinição é limitada por conta. Login duplicado pertencente a outro ID é recusado.
- `.htaccess` bloqueia arquivos `.bin`, `.cifrado`, temporários SQLite e `chaveiro-dados/`. `.gitignore` e o script de publicação também excluem esses arquivos e os logs locais.
- O redirecionamento HTTPS usa o domínio canônico e o estado HTTPS do Apache; não usa `Host` como destino nem `X-Forwarded-Proto` como prova de HTTPS. Só o acesso direto a `localhost`/loopback fica isento para desenvolvimento. Um proxy que termina TLS precisa comunicar o estado HTTPS por configuração confiável do servidor.
- Backup: pode ser baixado criptografado (AES-GCM 256, chave derivada da senha por PBKDF2). Sem a senha não há como restaurar. Sem criptografia, o arquivo leva o histórico financeiro e os hashes das senhas em texto aberto: guarde-o com cuidado.
- Log nunca leva senha nem dado pessoal (nome, placa, CPF, telefone).
- Conferir pacote antes de instalar (data, autor, downloads) e manter o lockfile.
- Chatbot ou IA no site: avisar o dono antes.

## Guarda e exclusão de dados (LGPD)
- O sistema não apaga dado sozinho. Uma vez por ano, o dono revisa clientes, veículos e orçamentos e exclui o que não precisa mais guardar.
- Pedido de titular (ver, corrigir ou excluir): confirmar que é a própria pessoa (mesmo telefone ou e-mail), atender em até 15 dias e anotar data e o que foi feito. Registros exigidos por lei (nota fiscal, por exemplo) ficam pelo prazo legal.

## Se houver vazamento ou invasão
1. Cortar o acesso: trocar senhas, desativar contas suspeitas; se preciso, tirar o painel do ar.
2. Guardar provas antes de mexer: copiar `chaveiro-dados/` e os logs da hospedagem.
3. Descobrir o que saiu, de quantas pessoas e desde quando.
4. Havendo risco ou dano relevante aos titulares, comunicar a ANPD (gov.br/anpd) e as pessoas afetadas em 3 dias úteis (em dobro para agente de pequeno porte) — Resolução CD/ANPD nº 15/2024.
5. Registrar o incidente, mesmo sem comunicação, e guardar por 5 anos.
6. Restaurar de cópia boa (`php ferramentas/restaurar-backup.php`) e corrigir a causa.

## Só o dono pode fazer
- Anotar o código de recuperação mostrado na tela (papel, fora do computador do balcão) e tocar em "Já guardei".
- Fazer backup pelo menos uma vez por semana; o Painel avisa quando passa de 7 dias. Guardar a senha dos backups criptografados.
- Ativar o 2FA no servidor e guardar os códigos reserva.
- Gravar o e-mail de alerta em `chaveiro-dados/email-alerta.txt`.
- Guardar cópia de `chaveiro-dados/chave-backup.bin` fora da hospedagem.
- Não enviar ZIPs nem `_backup*` para a hospedagem.
- Configurar DNS e HTTPS e conferir os cabeçalhos no servidor real.

Testes para fazer com o site no ar: ver [SEGURANCA-TESTES-NO-AR.md](SEGURANCA-TESTES-NO-AR.md).

Pendências de teste com o site no ar: ver [docs/PENDENTE-QUANDO-O-SITE-ESTIVER-NO-AR.md](docs/PENDENTE-QUANDO-O-SITE-ESTIVER-NO-AR.md) e [docs/CLOUDFLARE-BLINDAGEM.md](docs/CLOUDFLARE-BLINDAGEM.md).
