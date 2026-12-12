<?php
/** IP do visitante. O cabeçalho do Cloudflare só vale quando o pedido vem de um endereço do Cloudflare. */
declare(strict_types=1);

// https://www.cloudflare.com/ips-v4 e /ips-v6 (conferido em 12/12/2026)
const FAIXAS_CLOUDFLARE = [
    '173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18', '108.162.192.0/18', '190.93.240.0/20',
    '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22',
    '2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32', '2a06:98c0::/29', '2c0f:f248::/32',
];

function na_faixa(string $ip, string $faixa): bool
{
    [$rede, $bits] = explode('/', $faixa);
    $a = @inet_pton($ip);
    $b = inet_pton($rede);
    if ($a === false || strlen($a) !== strlen($b)) return false;
    $inteiros = intdiv((int) $bits, 8);
    $resto = (int) $bits % 8;
    if (strncmp($a, $b, $inteiros) !== 0) return false;
    return $resto === 0 || (ord($a[$inteiros]) >> (8 - $resto)) === (ord($b[$inteiros]) >> (8 - $resto));
}

function ip_real(string $remoto, string $doCloudflare): string
{
    if ($doCloudflare !== '' && filter_var($doCloudflare, FILTER_VALIDATE_IP)) {
        foreach (FAIXAS_CLOUDFLARE as $f) if (na_faixa($remoto, $f)) return $doCloudflare;
    }
    return substr($remoto, 0, 45);
}
