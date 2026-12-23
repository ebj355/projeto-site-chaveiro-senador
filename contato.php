<?php
/** Entrega o link de contato (tel, WhatsApp, e-mail) só quando o botão é clicado. */
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');

// Só aceita o clique do próprio site (o navegador sempre envia Origin)
$origem = parse_url($_SERVER['HTTP_ORIGIN'] ?? '', PHP_URL_HOST);
$host = preg_replace('/:\d+$/', '', (string)($_SERVER['HTTP_HOST'] ?? ''));
if ($_SERVER['REQUEST_METHOD'] !== 'POST'
    || ($_SERVER['HTTP_X_CONTATO'] ?? '') !== '1'
    || $origem !== $host) {
    http_response_code(404);
    exit;
}

// Telefone e e-mail ficam em chaveiro-dados (bloqueada pelo .htaccess)
// Preferência: variável CHAVEIRO_DADOS; depois a pasta fora da raiz pública (a mesma do painel); por último a antiga, dentro da raiz.
$dados = getenv('CHAVEIRO_DADOS') ?: (is_file(dirname(__DIR__) . '/chaveiro-dados/contato-config.php') ? dirname(__DIR__) . '/chaveiro-dados' : __DIR__ . '/chaveiro-dados');
// Função ip_real(): descobre o IP do visitante (confia no cabeçalho do Cloudflare só quando o pedido veio do Cloudflare).
require __DIR__ . '/api/ip.php';

// Limite por visitante: 30 cliques a cada 10 minutos
$pasta = $dados . '/limite-contato';
if (!is_file($dados . '/contato-config.php') || (!is_dir($pasta) && !@mkdir($pasta, 0700, true) && !is_dir($pasta))) {
    http_response_code(503);
    exit;
}
$ip = ip_real((string)($_SERVER['REMOTE_ADDR'] ?? ''), (string)($_SERVER['HTTP_CF_CONNECTING_IP'] ?? ''));
// Apaga de vez em quando os controles de visitantes antigos (mais de 1 hora)
if (random_int(1, 200) === 1) foreach (glob($pasta . '/*') ?: [] as $velho) if (is_file($velho) && filemtime($velho) < time() - 3600) @unlink($velho);
// IPv6: um visitante recebe um bloco /64 inteiro, então o controle é por bloco (senão cada endereço geraria um arquivo)
$bin = @inet_pton($ip);
$visitante = ($bin !== false && strlen($bin) === 16) ? bin2hex(substr($bin, 0, 8)) : $ip;
// Contador do visitante: um arquivo com o começo da janela de 10 minutos e o número de cliques, travado com flock para dois pedidos juntos não se atropelarem.
$f = fopen($pasta . '/' . hash('sha256', $visitante), 'c+');
if ($f === false) {
    http_response_code(503);
    exit;
}
flock($f, LOCK_EX);
[$inicio, $vezes] = array_map('intval', explode(' ', (string)stream_get_contents($f)) + [1 => '0']);
if (time() - $inicio >= 600) [$inicio, $vezes] = [time(), 0];
ftruncate($f, 0);
rewind($f);
fwrite($f, $inicio . ' ' . ++$vezes);
fclose($f);
if ($vezes > 30) {
    http_response_code(429);
    exit;
}
// Telefone, WhatsApp e e-mail reais (ficam fora da página, na pasta de dados).
$cfg = require $dados . '/contato-config.php';

// Tipo do clique (ligar, whats ou email) e o texto extra que o botão manda (limitado a 8000 caracteres).
$tipo  = (string)($_POST['c'] ?? '');
$extra = substr((string)($_POST['t'] ?? ''), 0, 8000);

switch ($tipo) {
    case 'ligar':
        $url = 'tel:' . $cfg['telefone'];
        break;
    case 'whats':
        // data-t já vem codificado (vai direto em ?text=); decodifica e codifica de novo por segurança
        $texto = rawurlencode(substr(rawurldecode($extra), 0, 300));
        $url = 'https://wa.me/' . $cfg['whatsapp'] . ($texto !== '' ? '?text=' . $texto : '');
        break;
    case 'email':
        // data-t no formato "subject=...&body=..."; só esses dois campos passam
        parse_str($extra, $p);
        $q = array_filter([
            'subject' => isset($p['subject']) ? substr((string)$p['subject'], 0, 150) : '',
            'body'    => isset($p['body']) ? (function_exists('mb_substr') ? mb_substr((string)$p['body'], 0, 1000) : substr((string)$p['body'], 0, 1000)) : '',
        ], static fn ($v) => $v !== '');
        $url = 'mailto:' . $cfg['email'] . ($q ? '?' . http_build_query($q, '', '&', PHP_QUERY_RFC3986) : '');
        break;
    default:
        http_response_code(404);
        exit;
}
// resposta é JSON (cabeçalho acima), com < > & escapados: não vira HTML
// nosemgrep: php.lang.security.injection.echoed-request.echoed-request
echo json_encode(['url' => $url], JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
