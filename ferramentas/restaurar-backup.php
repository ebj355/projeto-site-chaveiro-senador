<?php
/** Abre uma cópia cifrada do banco. Uso (só no terminal): php restaurar-backup.php copia.cifrado chave-backup.bin saida.sqlite */
declare(strict_types=1);
if (PHP_SAPI !== 'cli') exit;
[, $arq, $chave, $saida] = $argv + [null, null, null, null];
if (!$saida || !is_file($arq) || !is_file($chave)) exit("Uso: php restaurar-backup.php copia.cifrado chave-backup.bin saida.sqlite\n");
if (file_exists($saida)) exit("O arquivo de saída já existe. Escolha outro nome.\n");
$d = file_get_contents($arq);
$banco = openssl_decrypt(substr($d, 28), 'aes-256-gcm', file_get_contents($chave), OPENSSL_RAW_DATA, substr($d, 0, 12), substr($d, 12, 16));
if ($banco === false) exit("Chave errada ou arquivo alterado.\n");
file_put_contents($saida, $banco);
echo "Restaurado em $saida\n";
