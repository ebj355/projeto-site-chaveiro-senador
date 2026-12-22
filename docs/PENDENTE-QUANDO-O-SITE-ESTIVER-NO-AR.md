# Pendente: testes que só dá para fazer com o site no ar

Anotado em 21/12/2026. Nada abaixo foi testado, porque o site ainda não está no ar. Quando publicar, peça ao Claude: "faça os testes de docs/PENDENTE-QUANDO-O-SITE-ESTIVER-NO-AR.md". Marque cada item ao concluir.

## Ainda sem testar
- [ ] `api/ip.php` deve dar 403 (só `api/painel.php` responde); `/api/` não lista arquivos e responde com `Cache-Control: no-store`.
- [ ] Hospedagem: `chaveiro-dados/` deve ficar numa pasta FORA da pasta pública (o `.htaccess` é só a segunda barreira).
- [ ] Antes de publicar o painel: remover o atalho `admin/admin` de desenvolvimento (`admin/js/nucleo/sessao.js`, bloco marcado DESENVOLVIMENTO).
- [ ] Os caminhos da lista 1 de `SEGURANCA-TESTES-NO-AR.md` devem dar 403 ou 404 (`/.git/config`, `/chaveiro-dados/...`, `/servidor/...`, `/SEGURANCA.md`, `/package.json`, `/_backup*`).
- [ ] Cabeçalhos reais nas páginas: HSTS, CSP, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy (securityheaders.com). No Netlify vêm do `_headers`; no Apache, do `.htaccess`.
- [ ] HTTPS: `http://` e `www.` redirecionam para `https://chaveirosenador.com.br`; nota A ou melhor no ssllabs.com.
- [ ] Cloudflare: aplicar `docs/CLOUDFLARE-BLINDAGEM.md` (Access no `/admin`, WAF, limite de tentativas, bypass de cache em `/api` e `/admin`, origem fechada) e testar cada regra.
- [ ] Acesso direto ao IP da hospedagem (sem Cloudflare) deve ser recusado; confirmar que o IP real não aparece em DNS antigo.
- [ ] Painel: cookie `chaveiro_painel` com Secure, HttpOnly e SameSite=Strict; 6 senhas erradas bloqueiam; "Esqueci a senha" não revela se o usuário existe; 2FA obrigatório para administradores.
- [ ] Contato: `contato.php` recusa pedido sem o cabeçalho `X-Contato`, com outra origem e acima de 30 cliques em 10 minutos.
- [ ] Google: `site:chaveirosenador.com.br admin` não deve achar o painel; as páginas de erro e o painel têm `noindex`.
- [ ] Imagem de compartilhamento: colar o link no WhatsApp e conferir que `og-image.jpg` aparece.
- [ ] Netlify: o deploy conclui sem erro e `/admin`, `/api` e `/servidor` não existem no site publicado.
- [ ] Teste de invasão real (Red Team) contra o site no ar, com autorização sua: erros de permissão entre perfis (operador x admin), CSRF, troca de perfil por pedido manual, upload do catálogo, fluxo de recuperação de senha.
- [ ] Rodar `npm audit` e conferir os pacotes de novo (a última conferência foi em 15/12/2026).
