<?php
/** Catálogo público (destino do QR Code): entrega sempre a versão mais nova. */
declare(strict_types=1);
$dados = getenv('CHAVEIRO_DADOS') ?: dirname(__DIR__) . '/chaveiro-dados';
$candidatos = array_filter([$dados . '/catalogo-publicado.html', __DIR__ . '/catalogo/dist/catalogo-chaveiro-senador-corrigido.html'], 'is_file');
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
