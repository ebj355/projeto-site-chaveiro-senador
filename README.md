<p align="center">
  <img src="docs/marca/logo-github.png" alt="Chaveiro Senador: chaves, carimbos e estacionamento" width="520">
</p>

<p align="center"><strong>Chaveiro em Santo André há 46 anos.</strong><br>Chaves, carimbos e estacionamento, do site ao balcão.</p>

Este projeto reúne o site que traz o cliente e o painel que organiza a loja. O cliente acha o serviço, chama no WhatsApp e recebe o orçamento no celular. A loja controla carros, mensalistas, orçamentos e dinheiro em um lugar só.

<p align="center"><img src="docs/capturas/destaque.png" alt="Painel da loja no computador, site e orçamento no celular" width="820"></p>

**Situação:** site e painel prontos e testados no computador. Falta publicar no domínio e repetir os testes com o site no ar.

[A ideia](#a-ideia) · [Telas](#telas) · [Como funciona](#como-funciona) · [Lógica](#lógica) · [Estrutura](#estrutura) · [Rodar](#rodar-no-computador) · [Marca](#marca) · [O que falta](#o-que-falta)

## A ideia

Quem perde a chave não quer ler um site inteiro. Quer saber se a loja resolve e falar com alguém. E quem está no balcão não pode parar para procurar um papel enquanto chega outro carro.

O projeto cuida dos dois lados com três regras simples:

- **Rápido:** cada serviço e cada bairro tem a sua página, com os botões de ligar e WhatsApp sempre à mão.
- **Claro:** o cliente recebe um link com os itens, o total e a validade do orçamento.
- **Organizado:** a placa entra, o valor da saída aparece sozinho e o pagamento cai no relatório.

## Telas

### No celular do cliente

<p>
  <img src="docs/capturas/celular-1-inicio.png" alt="Página inicial no celular" width="190">
  <img src="docs/capturas/celular-2-servico.png" alt="Página de cópia de chaves" width="190">
  <img src="docs/capturas/celular-3-bairro.png" alt="Página do bairro Vila Marina" width="190">
  <img src="docs/capturas/celular-4-orcamento.png" alt="Orçamento aberto pelo QR Code" width="190">
</p>

### Site no computador

![Página inicial do site](docs/capturas/site-1-inicio.png)

### Painel da loja

![Carros no pátio, com o valor de cada um](docs/capturas/painel-2-patio.png)

| Mensalistas | Orçamentos |
|---|---|
| ![Mensalistas e vagas da semana](docs/capturas/painel-3-mensalistas.png) | ![Orçamentos salvos](docs/capturas/painel-5-orcamentos.png) |
| **Relatórios** | **Entrada** |
| ![Relatórios do estacionamento](docs/capturas/painel-4-relatorios.png) | ![Tela de entrada do painel](docs/capturas/painel-0-entrada.png) |

Os nomes, placas e valores das imagens são fictícios. Há mais em [`docs/capturas`](docs/capturas).

### Catálogo digital

<p align="center"><img src="catalogo/docs/imagens/catalogo-capa.png" alt="Capa do catálogo" width="300"></p>

## Como funciona

### O caminho do cliente

<p align="center"><img src="docs/diagramas/caminho-do-cliente.png" alt="O cliente busca o serviço, o site mostra a página certa, ele chama no WhatsApp, a loja cria o orçamento e envia o link, o cliente aprova, o serviço é feito e pago e entra no caixa" width="100%"></p>

### O caminho do carro

<p align="center"><img src="docs/diagramas/caminho-do-carro.png" alt="O carro chega, a placa é digitada ou lida pela câmera, ele fica no pátio, a saída calcula o valor, o pagamento é registrado e vai para o histórico, os relatórios e o dinheiro" width="100%"></p>

A câmera lê a placa no próprio aparelho. A foto não é enviada para nenhum serviço de fora.

### Situações do orçamento

<p align="center"><img src="docs/diagramas/situacoes-do-orcamento.png" alt="Situações do orçamento: aberto, aprovado, pago e vencido, com estorno" width="820"></p>

O orçamento também pode ir de aberto direto para pago. Depois de pago, ele só muda se o pagamento for estornado.

## Lógica

Com o servidor ligado, ele confere de novo os valores e as permissões. Mudar a tela não muda a regra. Os itens com ⚙ são ajustáveis nas configurações.

| Assunto | Regra |
|---|---|
| Estacionamento ⚙ | R$ 5,00 pela primeira hora e R$ 2,00 por hora a mais. Aceita faixas, tolerância e teto por dia |
| Placa | Padrão antigo ou Mercosul. O mesmo carro não entra duas vezes no pátio |
| Saída | O carro só deixa o pátio com a saída registrada |
| Mensalista | Tem dia de vencimento, horário combinado, contrato e aviso de atraso |
| Orçamento | Vale por 7 dias, se a loja não mudar a data. Depois disso, o link avisa que venceu |
| Link do orçamento | Mostra itens, total e observação. Nunca mostra nome ou telefone do cliente |
| Funcionário | Vê o histórico de ontem e hoje. O dono pode liberar mais telas, uma a uma |
| Exclusões | Funcionário apaga um registro por vez, com limite por hora |
| Dinheiro | Entradas e gastos são separados entre estacionamento e chaveiro |

Exemplo com a tabela padrão:

| Tempo parado | Conta | Valor |
|---|---|---|
| 40 minutos | primeira hora | R$ 5,00 |
| 1h30 | primeira hora + 1 | R$ 7,00 |
| 3h10 | primeira hora + 3 | R$ 11,00 |

### Segurança

- Não existe senha padrão. O dono cria a dele no primeiro acesso, com no mínimo 15 caracteres.
- Senhas erradas em sequência bloqueiam a entrada por um tempo.
- As senhas ficam embaralhadas e os backups saem criptografados.
- O banco de dados fica fora da pasta pública do site.
- As ações importantes ficam registradas na auditoria.

As regras completas estão em [`SEGURANCA.md`](SEGURANCA.md).

## Estrutura

<p align="center"><img src="docs/diagramas/estrutura.png" alt="Estrutura: o site, o catálogo e o painel conversam com a API em PHP, que guarda os dados no SQLite, fora da pasta pública" width="820"></p>

| Pasta | O que tem |
|---|---|
| `*.html` | Páginas do site: serviços, montadoras, bairros, dicas e contato |
| [`assets/`](assets) | Estilos, letras e JavaScript do site |
| [`imagens/`](imagens) | Fotos, logos e marcas |
| [`catalogo/`](catalogo) | Catálogo digital e o editor dele |
| [`docs/`](docs) | Guia técnico, testes, recuperação e imagens deste README |
| `admin/` 🔒 | Painel da loja |
| `api/` 🔒 | Regras e dados do painel |
| `testes/` 🔒 | Testes automáticos |
| `ferramentas/` 🔒 | Geração dos arquivos, das páginas de bairro e destas imagens |

🔒 Fica só no computador do dono. Não vai para o GitHub.

**Tecnologias:** HTML, CSS, JavaScript puro, Tailwind, PHP 8 e SQLite. A leitura de placa usa Tesseract.js.

## Rodar no computador

Precisa do [Python 3](https://www.python.org/downloads/). No Windows, dê dois cliques em **`1 - ABRIR SITE LOCAL.bat`**. Em outros sistemas:

```bash
python servidor-local.py 4177
```

| O quê | Endereço |
|---|---|
| Site | http://127.0.0.1:4177/chaveiro-em-santo-andre.html |
| Painel | http://127.0.0.1:4177/admin/index.html |

No painel, o primeiro acesso é com o usuário `admin` e a senha que você criar na hora. Sem o servidor PHP, os dados ficam só naquele navegador.

O passo a passo técnico está em [`docs/PARA-DESENVOLVER.md`](docs/PARA-DESENVOLVER.md).

## Marca

O mascote é uma chave de boné verde, com o nome da loja na aba. Ele aparece sobre um círculo amarelo, que lembra o latão da chave.

| Cor | Código | Uso |
|---|---|---|
| Verde cofre | `#12351F` | Fundos e títulos |
| Verde Senador | `#0B7A3B` | Botões e destaques |
| Amarelo latão | `#FACC15` | Chamadas e detalhes |
| Névoa | `#F3F6F2` | Fundo claro |

Letras: Montserrat e Inter. O logo está em [`docs/marca`](docs/marca) e em [`imagens`](imagens).

## O que falta

- [ ] Publicar no domínio, com HTTPS
- [ ] Repetir os testes de segurança com o site no ar
- [ ] Conferir o QR Code do orçamento em um celular de verdade
- [ ] Colocar serviços reais, com fotos, nas páginas de bairro
- [ ] Revisar o contrato de mensalista com um advogado

A lista completa está em [`docs/PENDENTE-QUANDO-O-SITE-ESTIVER-NO-AR.md`](docs/PENDENTE-QUANDO-O-SITE-ESTIVER-NO-AR.md).

## Autoria

Projeto de Eduardo Antonio Braga Junior para o Chaveiro e Carimbos Senador. Todos os direitos reservados, 2026 e 2027.

Fotos e mapas: [créditos](creditos-fotos.html). Ícones: Remix Icon. Letras: Montserrat, Inter e Bricolage Grotesque (OFL).
