<?php
/** Catálogo público (destino do QR Code): entrega sempre a versão mais nova. */
declare(strict_types=1);
$dados = getenv('CHAVEIRO_DADOS') ?: dirname(__DIR__) . '/chaveiro-dados';

// Só abre para endereço IP aprovado no painel (a mesma lista de "IPs autorizados"). Sem lista legível, ninguém entra.
require __DIR__ . '/api/ip.php';
// Consulta o banco do painel (tabela ips_autorizados) e diz se o IP do visitante foi aprovado; qualquer erro conta como "não".
function ip_aprovado(string $pasta): bool
{
    $arquivo = $pasta . '/painel.sqlite';
    if (!is_file($arquivo)) return false;
    try {
        $ip = ip_real((string) ($_SERVER['REMOTE_ADDR'] ?? ''), (string) ($_SERVER['HTTP_CF_CONNECTING_IP'] ?? ''));
        $pdo = new PDO('sqlite:' . $arquivo, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $pdo->exec('PRAGMA busy_timeout = 3000');
        $q = $pdo->prepare('SELECT 1 FROM ips_autorizados WHERE ip = ?');
        $q->execute([$ip]);
        return (bool) $q->fetchColumn();
    } catch (Throwable $e) {
        return false;
    }
}
if (!ip_aprovado($dados)) {
    http_response_code(403);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Robots-Tag: noindex');
    exit('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Catálogo restrito</title><body style="font-family:sans-serif;max-width:28rem;margin:3rem auto;padding:0 1rem;line-height:1.5"><h1>Catálogo restrito</h1><p>Este catálogo só abre nos aparelhos autorizados pelo Chaveiro Senador. Peça ao atendente para liberar o seu acesso.</p></body>');
}
// Escolhe o catálogo mais novo entre o publicado pelo painel e o que vem junto do site.
// ?c=id abre um dos outros catálogos (só o arquivo publicado dele; nunca cai no catálogo do site)
$qual = (string) ($_GET['c'] ?? '');
if ($qual !== '' && $qual !== 'principal') {
    if (!preg_match('/^[a-z0-9_]{1,60}$/', $qual)) { http_response_code(404); exit('Catálogo indisponível.'); }
    $candidatos = array_filter([$dados . '/catalogo-publicado-' . $qual . '.html'], 'is_file');
} else {
    $candidatos = array_filter([$dados . '/catalogo-publicado.html', __DIR__ . '/catalogo/dist/catalogo-chaveiro-senador-corrigido.html'], 'is_file');
}
if (!$candidatos) { http_response_code(404); exit('Catálogo indisponível.'); }
usort($candidatos, static fn ($a, $b) => filemtime($b) <=> filemtime($a));
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
header('X-Content-Type-Options: nosniff');
// "sandbox": a página não alcança o login nem os dados do painel
header("Content-Security-Policy: sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-ancestors 'self'");
header('Referrer-Policy: no-referrer');
header('X-Frame-Options: SAMEORIGIN');
header('Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()');
header('Cross-Origin-Resource-Policy: same-origin');
header('X-Robots-Tag: noindex');
readfile($candidatos[0]);
// quem deixou a página aberta recebe a versão nova ao voltar para ela
echo '<script>(function(){var t=Date.now();document.addEventListener("visibilitychange",function(){if(!document.hidden&&Date.now()-t>60000)location.reload();});})();</script>';
