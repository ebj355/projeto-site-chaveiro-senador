# Cloudflare: blindagem do site e do painel

Auditoria feita pelo código em 21/12/2026. As configurações abaixo ficam no painel do Cloudflare (só o dono altera) e não dá para provar sem o site no ar.

## O que o código já faz certo
- `api/ip.php` só confia no cabeçalho `CF-Connecting-IP` quando o pedido vem de um IP do Cloudflare. Quem acessa o servidor direto não consegue forjar o IP.
- O painel (`/api/painel.php`, `/admin/`) responde com `no-store`, `noindex` e CSP própria. Exige o cabeçalho `X-Chaveiro` e confere a origem.
- Limite de tentativas de login e de contato antes de ler o corpo do pedido.

## Configurar no Cloudflare (em ordem de importância)
1. **Cloudflare Access (Zero Trust, grátis)** em `chaveirosenador.com.br/admin*` e `/api/painel.php`: exigir o e-mail do dono. O painel passa a ter três portas (Access, login e 2FA).
2. **SSL/TLS**: modo **Full (strict)**, Always Use HTTPS ligado, TLS mínimo 1.2, HSTS ligado (12 meses, includeSubDomains).
3. **Cache**: regra "Bypass cache" para `/api/*`, `/admin/*`, `/contato.php`, `/catalogo.php`. Nunca usar "Cache Everything" no domínio todo (vaza dado de cliente).
4. **WAF**: ligar Managed Rules (Cloudflare Managed e OWASP). Regra própria para bloquear `/.git`, `/.env`, `/chaveiro-dados`, `/servidor`, `/ferramentas`, `/_backup*`, `/wp-admin`, `/wp-login.php`, `/xmlrpc.php`, `.sql` e `.bak`.
5. **Rate limiting**: 10 pedidos por minuto por IP em `POST /api/painel.php` (bloquear por 10 min) e 30 por 10 min em `/contato.php`.
6. **Bots**: Bot Fight Mode ligado. "Under Attack Mode" só durante um ataque.
7. **Origem fechada**: no firewall da hospedagem, aceitar a porta 443 só dos IPs do Cloudflare (cloudflare.com/ips) ou usar Authenticated Origin Pulls. Assim ninguém contorna o Cloudflare pelo IP real. Confira também que o IP da hospedagem não aparece em registros DNS antigos (`mail.`, `ftp.`) nem em e-mails enviados.
8. **DNSSEC** ligado, registro CAA, e SPF, DKIM e DMARC no e-mail.
9. **Hotlink Protection** ligado para as imagens.
10. **Contas**: 2FA no Cloudflare, na hospedagem, no GitHub e no registro do domínio. Token de API do Cloudflare só com a permissão mínima.

## Testes de fora, depois de configurar
- `/.git/config`, `/chaveiro-dados/contato-config.php`, `/servidor/servidor.js`, `/SEGURANCA.md`: devem dar 403 ou 404.
- `/admin/` deve pedir o login do Cloudflare Access antes de mostrar qualquer tela.
- Errar a senha do painel 6 vezes: tem de bloquear.
- Acessar pelo IP da hospedagem (sem Cloudflare): deve recusar.
- securityheaders.com e ssllabs.com: nota A ou melhor.
- Pesquisar `site:chaveirosenador.com.br admin` no Google para ver se o painel foi indexado.
