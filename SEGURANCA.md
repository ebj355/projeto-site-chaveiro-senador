# Segurança — Chaveiro Senador

## Regras que valem para qualquer mudança
- Nenhuma senha ou chave em JS, HTML, PHP versionado ou arquivo de exemplo. Segredos ficam em variáveis de ambiente ou em `chaveiro-dados/`, fora da pasta pública.
- Nunca rodar comando destrutivo (apagar dados, DROP, TRUNCATE, migração em banco real) sem confirmação do dono.
- Validar toda entrada no servidor por lista permitida; recalcular preços e totais no servidor.
- Toda saída de dado externo escapada (`textContent`, nunca `innerHTML` com dado do usuário).
- CSRF em toda ação que altera dados; login com tentativa registrada antes de conferir a senha.
- Senha com 12 caracteres ou mais; 2FA no admin.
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
- Ativar o 2FA no servidor e guardar os códigos reserva.
- Gravar o e-mail de alerta em `chaveiro-dados/email-alerta.txt`.
- Guardar cópia de `chaveiro-dados/chave-backup.bin` fora da hospedagem.
- Não enviar ZIPs nem `_backup*` para a hospedagem.
- Configurar DNS e HTTPS e conferir os cabeçalhos no servidor real.
