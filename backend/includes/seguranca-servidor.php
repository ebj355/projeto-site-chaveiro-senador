<?php
declare(strict_types=1);

/**
 * SEGURANÇA NO SERVIDOR — Chaveiro Senador
 *
 *   1. Auditoria encadeada por hash (mesmo formato do js/nucleo/auditoria.js)
 *   2. Bloqueio de login por tentativas (usuário e IP), 5 -> 15 -> 60 min
 *
 * Requer as tabelas de backend/schema-chaveiro.sql e um PDO (get_db()).
 *
 * CHAVE SECRETA (recomendado): defina AUDIT_HMAC_KEY num arquivo FORA do
 * banco (ex.: data/config.php, protegido por .htaccess). Com a chave, o hash
 * vira HMAC-SHA256 e quem só tem acesso ao banco não consegue refazer a
 * cadeia depois de alterar um registro.
 *     define('AUDIT_HMAC_KEY', 'valor-aleatorio-longo-gerado-uma-vez');
 * Sem a chave, usa SHA-256 simples (compatível com o modo navegador).
 * ATENÇÃO: trocar a chave depois invalida a verificação dos registros antigos.
 *
 * NOTA: este arquivo foi escrito sem poder ser executado no ambiente de
 * criação (sem PHP disponível). Rode primeiro em homologação e confira com
 * auditoria_verificar() — o hash de referência está no fim do arquivo.
 */

const AUDIT_GENESIS = '0000000000000000000000000000000000000000000000000000000000000000';
const AUDIT_SEP     = "\x1f";

/* ------------------------------------------------------------ utilitários */

function audit_limpar(string $v, int $max): string
{
    $v = mb_convert_encoding($v, 'UTF-8', 'UTF-8');                   // descarta bytes inválidos
    $v = preg_replace('/[\x00-\x1f\x7f]/u', ' ', $v) ?? '';           // controle (inclui o separador)
    return mb_substr($v, 0, $max, 'UTF-8');
}

/** IP vindo do TCP. Não usa X-Forwarded-For (qualquer cliente forja). */
function audit_ip(): string
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : '';
}

function audit_hash(array $r): string
{
    $conteudo = implode(AUDIT_SEP, [
        $r['criado_em'], $r['acao'], $r['usuario'], $r['detalhes'], $r['ip'], $r['hash_anterior'],
    ]);
    if (defined('AUDIT_HMAC_KEY') && AUDIT_HMAC_KEY !== '') {
        return hash_hmac('sha256', $conteudo, AUDIT_HMAC_KEY);
    }
    return hash('sha256', $conteudo);
}

/* ------------------------------------------------------------- auditoria */

/**
 * Grava um registro encadeado. Nunca derruba a página: se falhar, escreve
 * no error_log e devolve false.
 */
function auditoria_registrar(PDO $pdo, string $acao, string $detalhes = '', ?string $usuario = null): bool
{
    $travou = false;
    try {
        // Trava global curta: dois logins simultâneos não podem usar o mesmo
        // "hash anterior" (funciona até com a tabela vazia).
        $travou = (int) $pdo->query("SELECT GET_LOCK('chaveiro_audit_chain', 5)")->fetchColumn() === 1;
        if (!$travou) {
            error_log('auditoria_registrar: não conseguiu a trava da cadeia');
            return false;
        }
        $ultimo = $pdo->query('SELECT hash FROM audit_log ORDER BY id DESC LIMIT 1')->fetchColumn();

        $reg = [
            'criado_em'     => gmdate('Y-m-d H:i:s'),
            'acao'          => audit_limpar($acao, 64),
            'usuario'       => audit_limpar($usuario ?? (string) ($_SESSION['usuario'] ?? ''), 60),
            'detalhes'      => audit_limpar($detalhes, 500),
            'ip'            => audit_ip(),
            'hash_anterior' => $ultimo !== false ? (string) $ultimo : AUDIT_GENESIS,
        ];
        $reg['hash'] = audit_hash($reg);

        $pdo->prepare(
            'INSERT INTO audit_log (criado_em, acao, usuario, detalhes, ip, hash_anterior, hash)
             VALUES (:criado_em, :acao, :usuario, :detalhes, :ip, :hash_anterior, :hash)'
        )->execute($reg);
        return true;
    } catch (Throwable $e) {
        error_log('auditoria_registrar: ' . $e->getMessage());
        return false;
    } finally {
        if ($travou) {
            $pdo->query("SELECT RELEASE_LOCK('chaveiro_audit_chain')");
        }
    }
}

/**
 * Percorre o log inteiro, em blocos, conferindo a cadeia e cada hash.
 * @return array{ok:bool,total:int,erro_em_id:?int,motivo:string,ultimo_hash:string}
 *   ultimo_hash: guarde fora do servidor (e-mail/planilha) de vez em quando.
 *   É o que permite descobrir se os registros FINAIS foram apagados.
 */
function auditoria_verificar(PDO $pdo): array
{
    $esperado = AUDIT_GENESIS;
    $total    = 0;
    $lastId   = 0;
    $stmt     = $pdo->prepare('SELECT * FROM audit_log WHERE id > :id ORDER BY id ASC LIMIT 1000');

    while (true) {
        $stmt->execute([':id' => $lastId]);
        $bloco = $stmt->fetchAll(PDO::FETCH_ASSOC);
        if (!$bloco) {
            break;
        }
        foreach ($bloco as $r) {
            $lastId = (int) $r['id'];
            $total++;
            if (!hash_equals($esperado, (string) $r['hash_anterior'])) {
                return ['ok' => false, 'total' => $total, 'erro_em_id' => $lastId,
                        'motivo' => 'cadeia quebrada (registro removido ou reordenado)', 'ultimo_hash' => $esperado];
            }
            if (!hash_equals(audit_hash($r), (string) $r['hash'])) {
                return ['ok' => false, 'total' => $total, 'erro_em_id' => $lastId,
                        'motivo' => 'conteúdo alterado', 'ultimo_hash' => $esperado];
            }
            $esperado = (string) $r['hash'];
        }
    }
    return ['ok' => true, 'total' => $total, 'erro_em_id' => null, 'motivo' => '', 'ultimo_hash' => $esperado];
}

/* ------------------------------------------------------ limite de login */

const LOGIN_MAX_USUARIO = 5;      // erros por usuário antes de bloquear
const LOGIN_MAX_IP      = 20;     // erros por IP (pega quem testa vários usuários)
const LOGIN_ESCALA_MIN  = [5, 15, 60];
const LOGIN_JANELA_MIN  = 60;     // erros mais antigos que isso não contam

/**
 * Confere se o login está bloqueado. Chame ANTES de verificar a senha.
 * O bloqueio dura enquanto houver erros recentes demais; o tempo cresce
 * 5 -> 15 -> 60 min conforme o total de erros na janela de 60 min.
 * @return array{bloqueado:bool,restante_s:int}
 */
function login_verificar_bloqueio(PDO $pdo, string $usuario): array
{
    $usuario = audit_limpar(mb_strtolower(trim($usuario), 'UTF-8'), 60);
    $ip      = audit_ip();

    // só conta erros DEPOIS do último login bem-sucedido daquele usuário
    $q = $pdo->prepare(
        "SELECT COUNT(*) AS n, MAX(criado_em) AS ultimo, TIMESTAMPDIFF(SECOND, MAX(criado_em), NOW()) AS seg
           FROM login_attempts
          WHERE sucesso = 0
            AND criado_em > NOW() - INTERVAL " . LOGIN_JANELA_MIN . " MINUTE
            AND usuario = :u
            AND id > COALESCE((SELECT MAX(id) FROM login_attempts WHERE usuario = :u2 AND sucesso = 1), 0)"
    );
    $q->execute([':u' => $usuario, ':u2' => $usuario]);
    $porUsuario = $q->fetch(PDO::FETCH_ASSOC) ?: ['n' => 0, 'seg' => 0];

    $porIp = ['n' => 0, 'seg' => 0];
    if ($ip !== '') {
        $q = $pdo->prepare(
            "SELECT COUNT(*) AS n, TIMESTAMPDIFF(SECOND, MAX(criado_em), NOW()) AS seg
               FROM login_attempts
              WHERE sucesso = 0 AND ip = :ip
                AND criado_em > NOW() - INTERVAL " . LOGIN_JANELA_MIN . " MINUTE"
        );
        $q->execute([':ip' => $ip]);
        $porIp = $q->fetch(PDO::FETCH_ASSOC) ?: $porIp;
    }

    $restante = 0;
    foreach ([[(int) $porUsuario['n'], (int) $porUsuario['seg'], LOGIN_MAX_USUARIO],
              [(int) $porIp['n'], (int) $porIp['seg'], LOGIN_MAX_IP]] as [$n, $seg, $max]) {
        if ($n >= $max) {
            $rodada = intdiv($n, $max) - 1;                                   // 0, 1, 2...
            $min    = LOGIN_ESCALA_MIN[min($rodada, count(LOGIN_ESCALA_MIN) - 1)];
            $restante = max($restante, $min * 60 - $seg);
        }
    }
    return ['bloqueado' => $restante > 0, 'restante_s' => max(0, $restante)];
}

/** Registre o resultado de cada tentativa REAL (não registre as feitas durante bloqueio). */
function login_registrar_tentativa(PDO $pdo, string $usuario, bool $sucesso): void
{
    $usuario = audit_limpar(mb_strtolower(trim($usuario), 'UTF-8'), 60);
    $pdo->prepare('INSERT INTO login_attempts (usuario, ip, sucesso) VALUES (?, ?, ?)')
        ->execute([$usuario, audit_ip(), $sucesso ? 1 : 0]);

    if (random_int(1, 50) === 1) {                                            // faxina ocasional
        $pdo->exec('DELETE FROM login_attempts WHERE criado_em < NOW() - INTERVAL 30 DAY');
    }
    auditoria_registrar(
        $pdo,
        $sucesso ? 'login_sucesso' : 'login_falha',
        $sucesso ? '' : 'senha incorreta',
        $usuario
    );
}

/*
 * ---------------------------------------------------------------- USO
 * (num futuro api/login.php)
 *
 *   $b = login_verificar_bloqueio($pdo, $usuario);
 *   if ($b['bloqueado']) {
 *       auditoria_registrar($pdo, 'login_bloqueado', 'tentativa durante bloqueio', $usuario);
 *       http_response_code(429);
 *       header('Retry-After: ' . $b['restante_s']);
 *       exit(json_encode(['erro' => 'Muitas tentativas. Aguarde e tente de novo.']));
 *   }
 *   $ok = $linha && password_verify($senha, $linha['senha_hash']);
 *   login_registrar_tentativa($pdo, $usuario, $ok);
 *   // resposta de erro SEMPRE igual ("Usuário ou senha inválidos"), exista o usuário ou não
 *   // após sucesso: session_regenerate_id(true);
 *
 * PARIDADE COM O JAVASCRIPT — para este registro:
 *   criado_em=2026-01-02 03:04:05, acao=login_falha, usuario=joao,
 *   detalhes=senha incorreta, ip=203.0.113.9, hash_anterior=64 zeros
 * o SHA-256 (sem AUDIT_HMAC_KEY) deve ser:
 *   e9a56aafed1b74f93505a281b64a02085263cdfd4be998e08155e65b97275740
 */
