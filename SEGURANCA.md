# Segurança — Chaveiro Senador

## Regras que valem para qualquer mudança
- Nenhuma senha ou chave em JS, HTML, PHP versionado ou arquivo de exemplo. Segredos ficam em variáveis de ambiente ou em `chaveiro-dados/`, fora da pasta pública.
- Nunca rodar comando destrutivo (apagar dados, DROP, TRUNCATE, migração em banco real) sem confirmação do dono.
- Validar toda entrada no servidor por lista permitida; recalcular preços e totais no servidor.
- Toda saída de dado externo escapada (`textContent`, nunca `innerHTML` com dado do usuário).
- CSRF em toda ação que altera dados; login com tentativa registrada antes de conferir a senha.
- Senha com no mínimo `MIN_SENHA` caracteres (hoje 15), com letras E números, sem sequência (123456…, abcdef…, qwerty…) nem bloco repetido, e no máximo 72 (o bcrypt do servidor só lê 72 bytes). A mesma regra roda no navegador (`seguranca.js`, `validarSenhaForte`) e no servidor (`senha_fraca` em `painel.php`): mexeu em uma, mexa na outra. Vale para usuários, para a senha do Faturamento e para a senha do backup criptografado. O tamanho fica numa constante só (`MIN_SENHA` em `seguranca.js`, e `MIN_SENHA` em `painel.php`); nenhum texto de tela escreve o número à mão.
- 2FA no admin: opcional hoje. Ligar antes de publicar (ver checklist).
- Código de recuperação (modo local): aparece na tela uma única vez, com 64 bits, e nunca é gravado em arquivo no computador. O hash só é guardado quando o administrador confirma em "Já guardei". Cada código vale uma vez.
- A recuperação de senha faz o mesmo cálculo de hash mesmo quando o usuário não existe, para o tempo de resposta não revelar quais usuários existem.
- PBKDF2-SHA256 com 600.000 iterações para novas senhas no navegador. Hashes PBKDF2 antigos ainda válidos são atualizados após login; formatos SHA-256 antigos e fracos não autenticam e exigem redefinição de senha.
- No PHP, rejeitar corpo maior que 64 KB antes de ler rotas sem sessão; pedidos autenticados têm limite de 30 MB. Rate limit e bloqueio de IP ocorrem antes da leitura do corpo.
- Não criar sessão nas leituras públicas de FAQ, orçamento público e estado. Orçamento público usa somente `?c=` com código salvo no servidor; fragmentos `#d=` não são aceitos.
- O operador vê somente o histórico de ontem e hoje, pelo dia de São Paulo (fuso `America/Sao_Paulo`, não UTC). A resposta de conflito de gravação aplica o mesmo filtro. Clientes e orçamentos continuam disponíveis por serem necessários à permissão explícita de gerenciamento.
- Dinheiro e contas (duas áreas): vendas do chaveiro ficam em `chaveiro_vendas_v1` (o operador registra; lê só ontem e hoje; só o administrador estorna). O servidor confere cada venda nova ou alterada (campos permitidos, valor 0,01 a 100.000 com 2 casas, forma Dinheiro/Cartão/Pix, data válida, itens somando o total, troco, orçamento existente com o mesmo total, uma venda ativa por orçamento, estorno nunca desfeito) e confere o objeto `chaveiro_despesas_v1` (listas, valores, datas, áreas, tamanhos). Venda não é apagada: é estornada. Auditoria desses eventos grava só código, área e valor, nunca nome de cliente, placa ou telefone.
- Orçamento já pago, com venda ativa, não pode ser editado nem apagado pelo operador (o servidor recusa); só o administrador, depois de estornar o pagamento. O QR/link do orçamento abre `orcamento.html?c=código` (só no modo servidor, vale até a validade) e mostra itens, total e observação, nunca o cliente.
- Rota `evento` do servidor: no máximo 8 eventos a cada 10 s e 60 por hora por usuário; o texto livre é limpo e limitado a 120 caracteres. Sessão do PHP só é aberta quando o navegador já traz o cookie (ou no login, depois da senha conferida).
- Envio ao servidor que falhou (rede caiu): a cópia local NÃO é apagada ao fechar a aba (`adm_pendente`); no próximo login o painel guarda uma cópia (`adm_pendente_copia`, não vai para o backup) e avisa para conferir. O bloqueio de tentativas de login também fica na sessão do navegador (`adm_bloq_mem`), então vale mesmo com o armazenamento cheio.
- Pagamento no histórico aceita apenas Dinheiro, Cartão ou Pix; recebimento e troco são conferidos, e a tabela de preços é limitada e validada no servidor.
- O código de recuperação do servidor tem 64 bits e a redefinição é limitada por conta. Login duplicado pertencente a outro ID é recusado.
- `servidor-local.py` (só desenvolvimento) não entrega `SEGURANCA.md`, `package*.json`, `_headers`, `netlify.toml` nem `catalogo/dist/` (só os dois arquivos que a tela Catálogo abre) e manda CSP, `X-Frame-Options`, `nosniff` e `Referrer-Policy` iguais aos do `.htaccess`. `.htaccess` bloqueia arquivos `.bin`, `.cifrado`, temporários SQLite e `chaveiro-dados/`. `.gitignore` e o script de publicação também excluem esses arquivos e os logs locais.
- O redirecionamento HTTPS usa o domínio canônico e o estado HTTPS do Apache; não usa `Host` como destino nem `X-Forwarded-Proto` como prova de HTTPS. Só o acesso direto a `localhost`/loopback fica isento para desenvolvimento. Um proxy que termina TLS precisa comunicar o estado HTTPS por configuração confiável do servidor.
- Backup: o painel baixa sempre criptografado (AES-GCM 256, chave derivada da senha por PBKDF2 com 200.000 iterações; as senhas de login usam 600.000). Sem a senha não há como restaurar. O `manifesto.txt` dentro do zip fica em texto (login de quem gerou e contagens, sem dado de cliente). Ao restaurar, as vendas são conferidas pelas mesmas regras do servidor e um backup que traga administrador que não existe hoje só é aceito com a senha de quem restaura. Um zip não criptografado só vale se alguém o forjar ou for de versão antiga: trate com desconfiança.
- Log nunca leva senha nem dado pessoal (nome, placa, CPF, telefone).
- Auditoria: o registro que vale é o do servidor (cadeia com HMAC + âncora `registro-ancora.txt`, tela Segurança). O registro da tela Auditoria é do navegador: quem usa o computador pode apagá-lo. No modo local (sem PHP) não existe proteção de servidor; usar só para desenvolvimento.
- Não existe senha padrão nem atalho `admin/admin` (retirado em 31/12/2026). No primeiro acesso local, usuário `admin` e a senha forte que você criar. Conta antiga com `senhaDev` entra uma vez e é obrigada a trocar a senha.
- Criar ou promover administrador exige a senha de quem faz a mudança (servidor e tela).
- Câmera do Pátio e Modo 24 h (`?camera=1`): a câmera desliga ao sair, ao expirar a sessão e ao sair do Pátio, e não religa atrás da tela de login. No Modo 24 h a inatividade só é renovada enquanto a câmera está lendo e o usuário pode cadastrar entradas; o limite máximo de 8 h da sessão nunca é estendido (a tela mostra até que horas a sessão vale). Use um usuário próprio para o computador da câmera.
- Conferir pacote antes de instalar (data, autor, downloads) e manter o lockfile.
- Chatbot ou atendimento automático no site: avisar o dono antes.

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

## Antes de publicar (checklist)
1. ~~Remover o atalho `admin/admin`~~ feito em 31/12/2026.
2. Pasta de dados fora da raiz pública (`chaveiro-dados/` ao lado de `public_html`, ou `CHAVEIRO_DADOS`). Mover `contato-config.php` para lá; `contato.php` já procura primeiro a pasta de fora.
3. Definir `CHAVEIRO_CHAVE_REGISTRO` (32+ caracteres) no servidor, se possível, para a chave da cadeia de auditoria ficar fora da pasta de dados.
4. Rodar com PHP real: `python testes/servidor.e2e.py` e os outros `testes/*.e2e.py`. Em 31/12/2026 todos passaram com PHP 8.3 numa cópia local; repetir na versão de PHP da hospedagem.
5. Conferir no ar com `curl -I`: `/catalogo.php` (de IP autorizado: `Content-Security-Policy` com `sandbox`), `/catalogo/dist/catalogo-modelo.js` (404), `/admin/js/app.js` (`Cache-Control: no-store`), `/chaveiro-dados/`, `/api/ip.php`, `/codigo-recuperacao.txt`, `/registro-ancora.txt`, `/_headers`, `/netlify.toml`, `/SEGURANCA.md` (todos 403 ou 404).
6. Ligar o 2FA do administrador, anotar os códigos reserva, gravar `email-alerta.txt` e provocar um `LOGIN_BLOQUEADO` para ver o e-mail chegar.
7. Tela Segurança: "Histórico íntegro" depois do primeiro registro novo; baixar um backup e restaurar num ambiente de teste.
8. Repositório do GitHub privado (hoje está público). `orcamento.html` já existe: conferir o QR com o site no ar.
9. ~~Checagem de senha vazada (HIBP)~~ retirada em 31/12/2026: a CSP já a bloqueava e o painel não chama nenhum site de fora.
10. Limites conhecidos, aceitos: no modo local (sem PHP) quem abre o DevTools do próprio navegador consegue apagar a auditoria e os bloqueios; a isenção do limite de 30 acessos por usuário vale por IP conhecido (CGNAT pode compartilhar IP).
- Hash de senha no servidor: Argon2id quando o PHP tem (`hash_senha` em `painel.php`), senão bcrypt. Hash antigo é trocado sozinho no próximo login certo (`hash_desatualizado`). Nunca chamar `password_hash` direto: use `hash_senha`.
- Pós-quântico: cifra do backup AES-GCM 256 e PBKDF2-SHA256 (600.000 voltas) já servem; não adicionar RSA/ECC próprio. Troca de chaves (TLS/SSH) é da hospedagem e do OpenSSH, não do código.
- Banco do servidor: tem versão (`VERSAO_BANCO`, `migrar_banco()` em `painel.php`); toda mudança de tabela vira um passo novo ali, nunca um `ALTER` solto. A cópia `.vN.bak` antes da mudança é o rollback.
- Formulários do painel (`admin/js/nucleo/formulario-inteligente.js`): e-mail sem @ (ou sem domínio) não envia, o aviso aparece embaixo do campo e o digitado fica; envio repetido em menos de 2 s é ignorado; teclado e preenchimento automático completados onde faltam. Campo novo de e-mail só precisa de `type="email"` ou "email" no id. Botão que não é formulário e grava (Salvar, Enviar, Lançar…) também é conferido; marque `data-sem-trava` num botão que precise de clique repetido. Teste: `testes/formulario-inteligente.e2e.js`. O envio repetido ainda não é barrado no servidor.
- Armadilhas contra robôs em `painel.php` (`armadilha()`): o campo escondido `apelido_extra` do login (`hp-apelido`) e as rotas isca (`ROTAS_ISCA`: wp-login, phpmyadmin, env…) barram o IP por 24 h e registram `ARMADILHA` na auditoria. Não usar esses nomes em rota real.

## Formulário de contato do site (telefone-whatsapp-chaveiro-santo-andre.html)
- O e-mail, quando preenchido, precisa ter @ e domínio: sem isso o formulário não envia, o aviso aparece embaixo do campo e nada do que foi digitado é apagado.
- Clique duplo não envia duas vezes (trava até 2 s depois do envio).
- Campo escondido `apelido_extra` (armadilha para robôs): se vier preenchido, nada é enviado e o robô recebe a mesma mensagem de sucesso.
- A lógica fica em `assets/js/site.js`; depois de mexer, rodar `npm run build` para atualizar `site.min.js` (e subir o `?v=` da página).

## Login: teto global e custo do hash
- `MAX_LOGINS_MIN` (60): teto de tentativas de login por minuto no servidor todo, só para aparelho desconhecido. Passou do teto, responde 429 sem calcular o hash (protege processador e memória contra ataque com muitos IPs). Quem entra de aparelho já conhecido não é afetado. O evento `LOGIN_LIMITE_GLOBAL` aparece na Auditoria como ruído.
- `ARGON_OPCOES` (32 MB, 3 passadas, 1 thread): custo do Argon2id fixado no código. Se a hospedagem for fraca, baixe a memória; hashes antigos são refeitos no próximo login.
- Ordem do login (não mudar): IP barrado, limite por IP, limite por usuário+IP, teto global, e só então o hash.

## Nota de risco no login (decide antes do hash)
- `pontuar_risco()` soma sinais baratos, só para aparelho desconhecido: base 30; muitas falhas recentes do mesmo IP (+20 a partir de 3, +40 a partir de 10); navegador vazio ou de ferramenta (curl, python, sqlmap, hydra, nikto, burp...) +40; sem idioma (`Accept-Language`) +10; IP autorizado -50. Nada disso revela se o usuário existe.
- Nota >= `RISCO_NEGAR` (80): 403 antes de calcular o hash, e o pedido conta para o banimento do IP (evento `LOGIN_RISCO_ALTO`).
- Nota >= `RISCO_DOBRAR` (40): cada tentativa conta em dobro no limite de erros.
- Aparelho conhecido e endereço local (127.0.0.1, ::1) ficam de fora. Para testar com Kali: o `curl`/`sqlmap`/`hydra` serão negados de propósito; para testar o resto, use navegador ou autorize o IP do Kali na tela de IPs autorizados.
- Pendente: CAPTCHA para a faixa do meio (precisa de conta externa).

## Link próprio de cada catálogo

- `catalogo.php?c=<id>` entrega só o arquivo `catalogo-publicado-<id>.html` da pasta de dados (id validado por `^[a-z0-9_]{1,60}$`; nunca cai no catálogo do site; 404 se não existir). Passa pela mesma checagem de IP autorizado e pelos mesmos cabeçalhos (`sandbox`, CSP).
- `publicar-catalogo` (só administrador) aceita `id` (mesma validação) e `remover`; o catálogo principal não pode ser retirado. Mesmos filtros de conteúdo (sem script/estilo externo, quadro ou formulário). Eventos: `CATALOGO_PUBLICADO` (com o id) e `CATALOGO_RETIRADO`.
- Testado com PHP real em 31/12/2026 (`testes/invasao.e2e.py`).

## Regras novas do servidor (31/12/2026)
- Hora de entrada e de saída só no formato do painel (`hora_iso`). O `strtotime` sozinho aceita "now": a saída era gravada e sumia do histórico e dos relatórios.
- Lista é sempre lista (`por_id` recusa objeto): um `{}` gravado por um operador derrubava o Pátio e o Início de todos.
- Categoria e "Acessos" do funcionário valem no servidor (`permissoes_operador`). Podem tirar acessos ou somar os extras de `PERMISSOES_EXTRAS` (Mensalistas, Catálogo, Dicas, Relatórios, Dinheiro, excluir/corrigir no pátio, histórico). Cada extra abre só as chaves de `LIBERA_EXTRA`. Usuários, Configurações, Backup, Segurança e 2FA são sempre do administrador. Funcionário apaga um registro por vez, com limite por hora, e corrigir placa pede a senha dele.
- Termos de cofre e contato da empresa são guardados no servidor, com campos conferidos. Auditoria de cofre e de mensalista grava só o código, nunca nome ou placa.
- Armadilha de robô não barra pedido GET vindo de outro site (uma imagem em site alheio trancava o dono por 24 h).
- Banco na versão 2 (colunas `categoria` e `permissoes` em `usuarios`). Os arquivos de dados nascem com permissão 0600.
- Impressão: nunca `<script>` dentro da folha (a CSP bloqueia); usar `UI.imprimirAba(aba)`.
- `password.txt` é isca: fora do Git, bloqueado no `.htaccess` e no `servidor-local.py`.
- Teste de invasão: `python testes/invasao.e2e.py` (só contra a cópia local que ele mesmo sobe).
