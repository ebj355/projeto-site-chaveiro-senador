<?php
/**
 * API do painel (hospedagem com PHP + SQLite).
 * Guarda usuários e dados no servidor e confere login e permissão em toda chamada.
 * Os dados ficam FORA da pasta do site (variável CHAVEIRO_DADOS ou ../chaveiro-dados).
 * Não há senha nem chave neste arquivo.
 */
declare(strict_types=1);
require __DIR__ . '/ip.php';

const INATIVIDADE_S = 1800;
const DURACAO_S = 28800;
const MAX_PEDIDOS_MIN = 600; // por IP, em qualquer rota (o painel usa poucas por minuto)
const MAX_FALHAS = 5;        // por usuário + IP
const MAX_FALHAS_IP = 20;    // por IP: atingiu, o IP é barrado
const MAX_FALHAS_LOGIN = 30; // por usuário, somando todos os IPs
const MAX_FALHAS_RECUPERAR = 5; // por conta de administrador
const BLOQUEIO_S = 1800;
const BLOQUEIO_IP_S = 3600;
const MAX_CORPO = 30 * 1024 * 1024;
const MAX_CORPO_SEM_LOGIN = 64 * 1024;
const MIN_SENHA = 12;

// chave => [quem lê, quem grava]
const CHAVES = [
    'est_patio' => ['operador', 'operador'],
    'est_historico' => ['operador', 'operador'],
    'est_config' => ['operador', 'admin'],
    'chaveiro_clientes_v1' => ['operador', 'operador'],
    'chaveiro_orcamentos_v2' => ['operador', 'operador'],
    'chaveiro_favoritos_v1' => ['operador', 'operador'],
    'adm_auditoria' => ['admin', 'admin'],
    'adm_auditoria_ancora' => ['admin', 'admin'],
    'adm_senha_faturamento' => ['admin', 'admin'],
    'catalogo' => ['operador', 'admin'],
    'chaveiro_faq_dicas_v1' => ['admin', 'admin'],
];

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

// mesma lista em admin/js/nucleo/seguranca.js
const SENHAS_COMUNS = ['senha', 'senhas', 'minhasenha', 'password', 'passw', 'admin', 'administrador', 'chaveiro', 'senador', 'chaveirosenador', 'santoandre', 'qwerty', 'qwertyuiop', 'asdfghjkl', 'abc', 'abcd', 'abcdef', 'abcdefgh', 'brasil', 'corinthians', 'palmeiras', 'saopaulo', 'santos', 'flamengo', 'iloveyou', 'mudar', 'trocar', 'teste', 'welcome', 'letmein'];
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function responder(int $status, array $corpo): void
{
    http_response_code($status);
    echo json_encode($corpo, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function pasta_dados(): string
{
    $pasta = getenv('CHAVEIRO_DADOS') ?: dirname(__DIR__, 2) . '/chaveiro-dados';
    if (!is_dir($pasta) && !@mkdir($pasta, 0700, true)) {
        responder(500, ['erro' => 'Não foi possível criar a pasta de dados no servidor.']);
    }
    return $pasta;
}

function banco(): PDO
{
    static $pdo = null;
    if ($pdo) return $pdo;
    $pdo = new PDO('sqlite:' . pasta_dados() . '/painel.sqlite', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
    $pdo->exec('PRAGMA busy_timeout = 5000');
    $pdo->exec('CREATE TABLE IF NOT EXISTS usuarios (id TEXT PRIMARY KEY, login TEXT UNIQUE NOT NULL, nome TEXT NOT NULL, perfil TEXT NOT NULL, senha TEXT NOT NULL, ativo INTEGER NOT NULL, trocar INTEGER NOT NULL, sessao INTEGER NOT NULL DEFAULT 1, criado TEXT, ultimo TEXT)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS dados (chave TEXT PRIMARY KEY, valor TEXT NOT NULL, versao INTEGER NOT NULL)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS totp (id TEXT PRIMARY KEY, segredo TEXT NOT NULL, ativo INTEGER NOT NULL, ultimo INTEGER NOT NULL DEFAULT 0, reserva TEXT NOT NULL)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS pedidos (ip TEXT, minuto INTEGER, n INTEGER NOT NULL, PRIMARY KEY (ip, minuto))');
    $pdo->exec('CREATE TABLE IF NOT EXISTS falhas (login TEXT, ip TEXT, quando INTEGER)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS registro (quando TEXT, usuario TEXT, ip TEXT, navegador TEXT, acao TEXT, detalhe TEXT, hash TEXT)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS ips_barrados (ip TEXT PRIMARY KEY, ate INTEGER NOT NULL, motivo TEXT)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS ips_autorizados (ip TEXT PRIMARY KEY, nome TEXT)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS config (chave TEXT PRIMARY KEY, valor TEXT)');
    return $pdo;
}

function sql(string $q, array $p = []): PDOStatement
{
    $s = banco()->prepare($q);
    $s->execute($p);
    return $s;
}

function ip(): string { return ip_real((string) ($_SERVER['REMOTE_ADDR'] ?? ''), (string) ($_SERVER['HTTP_CF_CONNECTING_IP'] ?? '')); }

function segredo(): string
{
    $arq = pasta_dados() . '/chave-registro.bin';
    if (!is_file($arq)) { file_put_contents($arq, random_bytes(32), LOCK_EX); @chmod($arq, 0600); }
    return (string) file_get_contents($arq);
}

/** Cada linha leva o hash da anterior: apagar ou editar uma linha no banco quebra a cadeia. */
function elo(string $anterior, array $l): string
{
    return hash_hmac('sha256', implode("\x1f", [$anterior, $l['quando'], $l['usuario'], $l['ip'], $l['navegador'], $l['acao'], $l['detalhe']]), segredo());
}

function registrar(string $usuario, string $acao, string $detalhe = ''): void
{
    $l = ['quando' => gmdate('c'), 'usuario' => substr($usuario, 0, 30), 'ip' => ip(),
        'navegador' => substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 160), 'acao' => $acao, 'detalhe' => substr($detalhe, 0, 300)];
    // recusas repetidas do mesmo endereço entram uma vez por minuto: não dá para encher o banco
    if (in_array($acao, ['IP_BARRADO', 'IP_NAO_AUTORIZADO', 'ACESSO_SEM_LOGIN'], true)
        && sql('SELECT 1 FROM (SELECT quando, ip, acao FROM registro ORDER BY rowid DESC LIMIT 200) WHERE acao = ? AND ip = ? AND quando > ?',
            [$acao, $l['ip'], gmdate('c', time() - 60)])->fetchColumn()) return;
    $pdo = banco();
    $pdo->exec('BEGIN IMMEDIATE');
    $anterior = (string) sql('SELECT hash FROM registro ORDER BY rowid DESC LIMIT 1')->fetchColumn();
    sql('INSERT INTO registro VALUES (?, ?, ?, ?, ?, ?, ?)', [...array_values($l), elo($anterior, $l)]);
    $pdo->exec('COMMIT');
    if (isset(AVISOS[$acao])) alertar($acao);
}

// o que vale um e-mail para o dono (no máximo um de cada por hora, sem dado pessoal)
const AVISOS = [
    'LOGIN_BLOQUEADO' => 'Login bloqueado por senhas erradas',
    'IP_BARRADO_AUTOMATICO' => 'Um endereço foi barrado por senhas erradas',
    'RECUPERACAO_PEDIDA' => 'Alguém pediu o código de recuperação de senha',
    'DUAS_ETAPAS_DESLIGADA' => 'A verificação em duas etapas foi desligada',
];

/** Destino: variável CHAVEIRO_ALERTA_EMAIL ou o arquivo email-alerta.txt na pasta de dados. */
function alertar(string $acao): void
{
    $arq = pasta_dados() . '/email-alerta.txt';
    $para = trim((string) (getenv('CHAVEIRO_ALERTA_EMAIL') ?: (is_file($arq) ? file_get_contents($arq) : '')));
    if (!filter_var($para, FILTER_VALIDATE_EMAIL)) return;
    $chave = 'aviso_' . $acao;
    if (time() - (int) sql('SELECT valor FROM config WHERE chave = ?', [$chave])->fetchColumn() < 3600) return;
    sql('INSERT OR REPLACE INTO config VALUES (?, ?)', [$chave, (string) time()]);
    @mail($para, 'Chaveiro Senador: aviso de segurança', AVISOS[$acao] . ' em ' . gmdate('d/m/Y H:i') . " (UTC).\nConfira a tela Auditoria do painel.", 'Content-Type: text/plain; charset=utf-8');
}

function cadeia_integra(): bool
{
    $anterior = '';
    foreach (sql('SELECT * FROM registro ORDER BY rowid') as $l) {
        if (!hash_equals(elo($anterior, $l), (string) $l['hash'])) return false;
        $anterior = $l['hash'];
    }
    return true;
}

function somente_autorizados(): bool { return sql("SELECT valor FROM config WHERE chave = 'somente_autorizados'")->fetchColumn() === '1'; }

/** Barra o pedido antes de qualquer outra coisa. */
function barrar_ip(): void
{
    $liberar = pasta_dados() . '/liberar-acesso.txt'; // saída de emergência: só quem tem acesso à hospedagem cria
    if (is_file($liberar)) {
        sql('DELETE FROM ips_barrados'); sql('DELETE FROM falhas'); sql("DELETE FROM config WHERE chave = 'somente_autorizados'");
        @unlink($liberar);
        registrar('servidor', 'ACESSO_LIBERADO');
    }
    sql('DELETE FROM ips_barrados WHERE ate > 0 AND ate < ?', [time()]);
    $barrado = sql('SELECT 1 FROM ips_barrados WHERE ip = ?', [ip()])->fetchColumn();
    $fora = somente_autorizados() && !sql('SELECT 1 FROM ips_autorizados WHERE ip = ?', [ip()])->fetchColumn();
    if ($barrado || $fora) {
        if (($_GET['acao'] ?? '') !== 'estado') registrar('', $barrado ? 'IP_BARRADO' : 'IP_NAO_AUTORIZADO', (string) ($_GET['acao'] ?? ''));
        else return; // o painel ainda precisa saber que existe servidor
        responder(403, ['erro' => 'Acesso não autorizado deste endereço.']);
    }
}

function https(): bool
{
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
}

function iniciar_sessao(): void
{
    ini_set('session.use_strict_mode', '1');
    session_name('chaveiro_painel');
    session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => https(), 'httponly' => true, 'samesite' => 'Strict']);
    session_start();
}

/** Usuário da sessão, conferido no banco a cada chamada. Encerra com 401 se não houver. */
function exigir_usuario(): array
{
    $agora = time();
    $id = $_SESSION['id'] ?? null;
    if ($id && $agora - $_SESSION['uso'] < INATIVIDADE_S && $agora - $_SESSION['inicio'] < DURACAO_S) {
        $u = sql('SELECT * FROM usuarios WHERE id = ?', [$id])->fetch();
        if ($u && $u['ativo'] && (int) $u['sessao'] === $_SESSION['versao']) {
            $_SESSION['uso'] = $agora;
            return $u;
        }
    }
    $_SESSION = [];
    if (($_GET['acao'] ?? '') !== 'usuarios') registrar('', 'ACESSO_SEM_LOGIN', (string) ($_GET['acao'] ?? ''));
    responder(401, ['erro' => 'Sessão encerrada. Entre novamente.']);
}

function publico(array $u): array
{
    return ['id' => $u['id'], 'login' => $u['login'], 'nome' => $u['nome'], 'perfil' => $u['perfil'],
        'ativo' => (bool) $u['ativo'], 'trocarSenha' => (bool) $u['trocar'], 'criadoEm' => $u['criado'], 'ultimoLogin' => $u['ultimo']];
}

function faq_dicas_href_valido(string $href): bool
{
    if ($href === '' || strlen($href) > 2048 || preg_match('/[\x00-\x20]/', $href) || strpos($href, '//') === 0) return false;
    $esquema = parse_url($href, PHP_URL_SCHEME);
    return $esquema === null || in_array(strtolower((string) $esquema), ['http', 'https', 'tel', 'mailto'], true);
}

function faq_dicas_arvore_valida(array $nos, int $profundidade, int &$total): bool
{
    if ($profundidade > 24) return false;
    $tags = ['a', 'b', 'br', 'details', 'div', 'em', 'h5', 'i', 'li', 'ol', 'p', 'span', 'strong', 'summary', 'table', 'tbody', 'td', 'th', 'thead', 'tr', 'ul'];
    foreach ($nos as $no) {
        $total++;
        if ($total > 4000 || !is_array($no)) return false;
        if (array_key_exists('text', $no)) {
            if (count($no) !== 1 || !is_string($no['text']) || strlen($no['text']) > 25000) return false;
            continue;
        }
        if (count($no) !== 3 || !isset($no['tag'], $no['attrs'], $no['children'])) return false;
        if (!is_string($no['tag']) || !in_array($no['tag'], $tags, true) || !is_array($no['attrs']) || !is_array($no['children'])) return false;
        foreach ($no['attrs'] as $nome => $valor) {
            if ($nome === 'class' && is_string($valor) && preg_match('/^[a-zA-Z0-9 _-]{1,120}$/', $valor)) continue;
            if ($nome === 'id' && is_string($valor) && preg_match('/^[a-zA-Z0-9_-]{1,80}$/', $valor)) continue;
            if ($nome === 'href' && $no['tag'] === 'a' && is_string($valor) && faq_dicas_href_valido($valor)) continue;
            if ($nome === 'target' && $no['tag'] === 'a' && $valor === '_blank') continue;
            if ($nome === 'open' && $no['tag'] === 'details' && $valor === true) continue;
            return false;
        }
        if (!faq_dicas_arvore_valida($no['children'], $profundidade + 1, $total)) return false;
    }
    return true;
}

function faq_dicas_valido(string $valor): bool
{
    if (strlen($valor) > 2 * 1024 * 1024) return false;
    $dados = json_decode($valor, true);
    if (!is_array($dados) || ($dados['versao'] ?? null) !== 1) return false;
    if (!isset($dados['categorias'], $dados['itens']) || !is_array($dados['categorias']) || !is_array($dados['itens'])) return false;
    if (count($dados['categorias']) > 80 || count($dados['itens']) > 500) return false;

    $ids = [];
    $categorias = [];
    $ancoras = [];
    $temas = ['emergencia', 'automotivo', 'fechaduras', 'atendimento', 'chaves', 'carro', 'seguranca'];
    foreach ($dados['categorias'] as $categoria) {
        if (!is_array($categoria)) return false;
        $id = $categoria['id'] ?? null;
        $tipo = $categoria['kind'] ?? null;
        $nome = $categoria['name'] ?? null;
        $descricao = $categoria['description'] ?? null;
        $tema = $categoria['theme'] ?? null;
        $icone = $categoria['icon'] ?? null;
        $ordem = $categoria['order'] ?? null;
        if (!is_string($id) || !preg_match('/^[a-zA-Z0-9_-]{1,60}$/', $id) || isset($ids[$id])) return false;
        if (!in_array($tipo, ['faq', 'dica'], true) || !is_string($nome) || trim($nome) === '' || strlen($nome) > 80) return false;
        if (!is_string($descricao) || strlen($descricao) > 300 || !in_array($tema, $temas, true)) return false;
        if (!is_string($icone) || !preg_match('/^ri-[a-z0-9-]{1,60}$/', $icone) || !is_int($ordem) || $ordem < 0) return false;
        $ids[$id] = true;
        $categorias[$id] = $tipo;
    }

    foreach ($dados['itens'] as $item) {
        if (!is_array($item)) return false;
        $id = $item['id'] ?? null;
        $categoria = $item['categoryId'] ?? null;
        $titulo = $item['title'] ?? null;
        $resumo = $item['summary'] ?? null;
        $corpo = $item['body'] ?? null;
        $arvore = $item['bodyTree'] ?? null;
        $ancora = $item['anchor'] ?? null;
        $ordem = $item['order'] ?? null;
        if (!is_string($id) || !preg_match('/^[a-zA-Z0-9_-]{1,60}$/', $id) || isset($ids[$id])) return false;
        if (!is_string($categoria) || !isset($categorias[$categoria])) return false;
        if (!is_string($titulo) || trim($titulo) === '' || strlen($titulo) > 160) return false;
        if (!is_string($resumo) || strlen($resumo) > 500 || !is_string($corpo) || trim($corpo) === '' || strlen($corpo) > 25000) return false;
        if ($arvore !== null) {
            if (!is_array($arvore)) return false;
            $totalNos = 0;
            if (!faq_dicas_arvore_valida($arvore, 0, $totalNos)) return false;
        }
        if (!is_string($ancora) || strlen($ancora) > 60 || ($ancora !== '' && !preg_match('/^faq-[a-zA-Z0-9_-]{1,55}$/', $ancora))) return false;
        if ($ancora !== '' && ($categorias[$categoria] !== 'faq' || isset($ancoras[$ancora]))) return false;
        if ($categorias[$categoria] === 'faq' && $resumo !== '') return false;
        if (!is_int($ordem) || $ordem < 0) return false;
        $ids[$id] = true;
        if ($ancora !== '') $ancoras[$ancora] = true;
    }
    return true;
}

/** Código de 6 dígitos (RFC 6238) para o segredo em base32 no passo de 30 s. */
function totp_codigo(string $segredo, int $passo): string
{
    $bits = '';
    foreach (str_split($segredo) as $c) $bits .= str_pad(decbin(strpos(BASE32, $c)), 5, '0', STR_PAD_LEFT);
    $chave = '';
    foreach (str_split($bits, 8) as $byte) if (strlen($byte) === 8) $chave .= chr(bindec($byte));
    $h = hash_hmac('sha1', pack('J', $passo), $chave, true);
    $n = unpack('N', substr($h, ord($h[19]) & 15, 4))[1] & 0x7fffffff;
    return str_pad((string) ($n % 1000000), 6, '0', STR_PAD_LEFT);
}

/** Aceita o código do aplicativo (uma vez cada) ou um código reserva (que é descartado). */
function totp_confere(array $t, string $codigo): bool
{
    $codigo = preg_replace('/[^0-9a-f]/', '', strtolower($codigo));
    if (strlen($codigo) === 6) {
        foreach ([-1, 0, 1] as $d) {
            $passo = intdiv(time(), 30) + $d;
            // o UPDATE condicional impede reusar o mesmo código, mesmo em pedidos simultâneos
            if (hash_equals(totp_codigo($t['segredo'], $passo), $codigo))
                return sql('UPDATE totp SET ultimo = ? WHERE id = ? AND ultimo < ?', [$passo, $t['id'], $passo])->rowCount() === 1;
        }
        return false;
    }
    $reserva = json_decode($t['reserva'], true);
    $i = array_search(hash('sha256', $codigo), $reserva, true);
    if ($i === false) return false;
    array_splice($reserva, $i, 1);
    return sql('UPDATE totp SET reserva = ? WHERE id = ? AND reserva = ?', [json_encode($reserva), $t['id'], $t['reserva']])->rowCount() === 1;
}

/** Hash fixo (gerado uma vez) usado quando o usuário não existe: mesmo custo de um real. */
function hash_falso(): string
{
    $h = (string) sql("SELECT valor FROM config WHERE chave = 'hash_falso'")->fetchColumn();
    if ($h === '') {
        $h = password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT);
        sql("INSERT OR IGNORE INTO config VALUES ('hash_falso', ?)", [$h]);
    }
    return $h;
}

function senha_fraca(string $s, string $login): string
{
    if (strlen($s) < MIN_SENHA || strlen($s) > 128) return 'A senha precisa ter de ' . MIN_SENHA . ' a 128 caracteres.';
    // sobra só as letras: "Chaveiro@2026" vira "chaveiro"
    $nucleo = preg_replace('/[^a-z]/', '', strtolower($s));
    if (in_array($nucleo, SENHAS_COMUNS, true) || count(array_unique(str_split($s))) < 6) return 'Essa senha é muito comum. Escolha outra.';
    if (!preg_match('/[A-Za-z]/', $s) || !preg_match('/\d/', $s)) return 'Use letras e números na senha.';
    if (stripos($s, $login) !== false) return 'A senha não pode conter o nome de usuário.';
    return '';
}

function abrir_sessao(array $u): void
{
    session_regenerate_id(true);
    $_SESSION = ['id' => $u['id'], 'versao' => (int) $u['sessao'], 'inicio' => time(), 'uso' => time()];
}

/**
 * Conta e registra a tentativa na mesma transação, ANTES de conferir a senha ou o código:
 * pedidos simultâneos não passam do limite. Devolve false se o limite já estourou.
 */
function reservar_tentativa(string $chave, array $limites): bool
{
    $pdo = banco();
    $pdo->exec('BEGIN IMMEDIATE');
    sql('DELETE FROM falhas WHERE quando < ?', [time() - BLOQUEIO_S]);
    foreach ($limites as [$onde, $valores, $maximo]) {
        if ((int) sql("SELECT COUNT(*) FROM falhas WHERE $onde", $valores)->fetchColumn() >= $maximo) {
            $pdo->exec('COMMIT');
            return false;
        }
    }
    sql('INSERT INTO falhas VALUES (?, ?, ?)', [$chave, ip(), time()]);
    $pdo->exec('COMMIT');
    return true;
}

/** Sem usuários: gera um código de instalação em um arquivo que só o dono da hospedagem lê. */
function codigo_instalacao(): string
{
    $arq = pasta_dados() . '/codigo-instalacao.txt';
    if (!is_file($arq)) {
        file_put_contents($arq, bin2hex(random_bytes(6)) . "\n", LOCK_EX);
        @chmod($arq, 0600);
    }
    return trim((string) file_get_contents($arq));
}

function sem_usuarios(): bool { return (int) sql('SELECT COUNT(*) FROM usuarios')->fetchColumn() === 0; }

/** Lista gravada (id => registro em ordem estável). null = conteúdo que não é uma lista de registros. */
function por_id(?string $json): ?array
{
    $lista = json_decode($json ?? '[]', true);
    if (!is_array($lista)) return null;
    $saida = [];
    foreach ($lista as $r) {
        if (!is_array($r) || !isset($r['id']) || !is_string($r['id']) || isset($saida[$r['id']])) return null;
        ksort($r);
        $saida[$r['id']] = $r;
    }
    return $saida;
}

/** O operador consulta apenas o histórico de ontem e hoje. */
function historico_operador(string $json): string
{
    $lista = json_decode($json, true);
    if (!is_array($lista)) throw new UnexpectedValueException('Histórico inválido no banco.');
    $hoje = gmdate('Y-m-d');
    $ontem = gmdate('Y-m-d', time() - 86400);
    $recente = [];
    foreach ($lista as $registro) {
        if (!is_array($registro)) throw new UnexpectedValueException('Registro inválido no histórico.');
        $data = substr((string) ($registro['saida'] ?? $registro['entrada'] ?? ''), 0, 10);
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $data) && $data >= $ontem && $data <= $hoje) $recente[] = $registro;
    }
    $resultado = json_encode($recente, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($resultado === false) throw new UnexpectedValueException('Não foi possível filtrar o histórico.');
    return $resultado;
}

/**
 * O que o operador pode mudar em cada lista, registro por registro (o administrador não passa por aqui).
 * Devolve '' ou o motivo da recusa.
 */
function regra_operador(string $chave, ?string $antes, string $depois): string
{
    if (!in_array($chave, ['est_patio', 'est_historico', 'chaveiro_clientes_v1', 'chaveiro_orcamentos_v2'], true)) return '';
    $a = por_id($antes);
    $d = por_id($depois);
    if ($d === null) return 'Conteúdo inválido.';
    if ($chave === 'est_patio' && count(array_column($d, 'placa')) !== count(array_unique(array_column($d, 'placa')))) return 'Este veículo já está no pátio.';
    $a ??= [];
    $removidos = array_diff_key($a, $d);
    $alterados = array_filter(array_intersect_key($d, $a), static fn ($r, $id) => $r !== $a[$id], ARRAY_FILTER_USE_BOTH);
    if ($chave === 'est_historico' && ($removidos || $alterados)) return 'Só o administrador altera ou exclui o histórico.';
    if ($chave === 'est_patio') {
        if ($alterados) return 'Só o administrador altera um veículo já lançado.';
        $hist = por_id(sql("SELECT valor FROM dados WHERE chave = 'est_historico'")->fetchColumn() ?: null) ?? [];
        if (array_diff_key($removidos, $hist)) return 'Registre a saída antes de liberar o veículo.';
    }
    if (count($removidos) > 1) return 'Só o administrador apaga vários registros de uma vez.';
    return '';
}

/** Valor do estacionamento, igual ao de admin/js/nucleo/regras-estacionamento.js, com a tabela gravada no servidor. */
function valor_estacionamento(int $minutos): float
{
    $c = json_decode((string) sql("SELECT valor FROM dados WHERE chave = 'est_config'")->fetchColumn(), true);
    $c = (is_array($c) ? $c : []) + ['valorMinimo' => 5, 'valorHoraAdicional' => 2, 'toleranciaMin' => 0];
    $excedente = $minutos - 60 - (float) $c['toleranciaMin'];
    return round((float) $c['valorMinimo'] + (float) $c['valorHoraAdicional'] * ($excedente > 0 ? ceil($excedente / 60) : 0), 2);
}

/** Confere um registro novo ou alterado pelo operador. Devolve '' ou o motivo da recusa. */
function registro_invalido(string $chave, array $r): string
{
    if ($chave === 'chaveiro_orcamentos_v2') {
        $centavos = 0;
        $itens = array_merge((array) ($r['produtos'] ?? []), (array) ($r['extras'] ?? []));
        if (count($itens) > 200) return 'Itens demais no orçamento.';
        foreach ($itens as $i) {
            $q = $i['qtd'] ?? null;
            $v = $i['valor'] ?? null;
            if (!is_int($q) || $q < 1 || $q > 999 || !(is_int($v) || is_float($v)) || $v < 0 || $v > 100000) return 'Quantidade ou valor inválido no orçamento.';
            $centavos += (int) round($q * $v * 100);
        }
        return abs($centavos - (int) round((float) ($r['total'] ?? -1) * 100)) > 0 ? 'O total do orçamento não confere.' : '';
    }
    if ($chave !== 'est_patio' && $chave !== 'est_historico') return '';
    $campos = ['id', 'nome', 'placa', 'entrada', 'modelo', 'chave', 'registradoPor'];
    if ($chave === 'est_historico') array_push($campos, 'saida', 'minutos', 'valor', 'pagamento', 'tabela', 'recebidoPor', 'valorRecebido', 'troco');
    if (array_diff(array_keys($r), $campos)) return 'Campo não permitido.';
    foreach ($r as $k => $v) if ($k !== 'tabela' && !(is_scalar($v) && strlen((string) $v) <= 200)) return 'Campo inválido.';
    if (!preg_match('/^[A-Z0-9-]{7,8}$/', (string) ($r['placa'] ?? ''))) return 'Placa inválida.';
    $entrada = strtotime((string) ($r['entrada'] ?? ''));
    if ($entrada === false || $entrada > time() + 300) return 'Hora de entrada inválida.';
    if ($chave === 'est_patio') return '';

    $pagamento = $r['pagamento'] ?? null;
    if (!is_string($pagamento) || !in_array($pagamento, ['Dinheiro', 'Cartão', 'Pix'], true)) return 'Forma de pagamento inválida.';

    $tabela = $r['tabela'] ?? null;
    $camposTabela = ['valorMinimo', 'valorHoraAdicional', 'toleranciaMin'];
    if (!is_array($tabela) || count($tabela) !== count($camposTabela) ||
        array_diff(array_keys($tabela), $camposTabela) || array_diff($camposTabela, array_keys($tabela))) {
        return 'Tabela de preços inválida.';
    }
    if (!(is_int($tabela['valorMinimo']) || is_float($tabela['valorMinimo'])) ||
        !(is_int($tabela['valorHoraAdicional']) || is_float($tabela['valorHoraAdicional'])) ||
        !is_int($tabela['toleranciaMin']) ||
        !is_finite((float) $tabela['valorMinimo']) || !is_finite((float) $tabela['valorHoraAdicional']) ||
        $tabela['valorMinimo'] < 0 || $tabela['valorMinimo'] > 999 ||
        $tabela['valorHoraAdicional'] < 0 || $tabela['valorHoraAdicional'] > 999 ||
        $tabela['toleranciaMin'] < 0 || $tabela['toleranciaMin'] > 59) {
        return 'Tabela de preços inválida.';
    }
    $config = json_decode((string) sql("SELECT valor FROM dados WHERE chave = 'est_config'")->fetchColumn(), true);
    $config = (is_array($config) ? $config : []) + ['valorMinimo' => 5, 'valorHoraAdicional' => 2, 'toleranciaMin' => 0];
    foreach ($camposTabela as $campo) {
        if ((float) $tabela[$campo] !== (float) $config[$campo]) return 'A tabela de preços mudou. Atualize o painel e tente novamente.';
    }

    $valor = $r['valor'] ?? null;
    if (!(is_int($valor) || is_float($valor)) || !is_finite((float) $valor) || $valor < 0 || $valor > 100000) {
        return 'Valor da saída inválido.';
    }
    if (!is_int($r['minutos'] ?? null) || $r['minutos'] < 0) return 'Permanência inválida.';

    $temRecebido = array_key_exists('valorRecebido', $r);
    $temTroco = array_key_exists('troco', $r);
    if ($pagamento === 'Dinheiro') {
        if ($temRecebido !== $temTroco) return 'Valor recebido e troco devem ser informados juntos.';
        if ($temRecebido) {
            $recebido = $r['valorRecebido'];
            $troco = $r['troco'];
            if (!(is_int($recebido) || is_float($recebido)) || !(is_int($troco) || is_float($troco)) ||
                !is_finite((float) $recebido) || !is_finite((float) $troco) ||
                $recebido < $valor || $recebido > 100000 || $troco < 0 || $troco > 100000 ||
                abs(round(($recebido - $valor) * 100) / 100 - $troco) > 0.001) {
                return 'Valor recebido ou troco inválido.';
            }
        }
    } elseif ($temRecebido || $temTroco) {
        return 'Valor recebido e troco só podem ser informados para pagamento em dinheiro.';
    }

    $noPatio = por_id(sql("SELECT valor FROM dados WHERE chave = 'est_patio'")->fetchColumn() ?: null)[$r['id']] ?? null;
    if (!$noPatio || $noPatio['placa'] !== $r['placa'] || $noPatio['entrada'] !== $r['entrada']) return 'Saída sem entrada correspondente no pátio.';
    $saida = strtotime((string) ($r['saida'] ?? ''));
    if ($saida === false || $saida < $entrada || $saida < time() - 1800 || $saida > time() + 300) return 'Hora de saída inválida. Abra a saída novamente.';
    $minutos = intdiv($saida - $entrada, 60);
    if (abs((int) ($r['minutos'] ?? -1) - $minutos) > 1) return 'Permanência não confere.';
    if (abs((float) ($r['valor'] ?? -1) - valor_estacionamento((int) $r['minutos'])) > 0.001) return 'Valor não confere com a tabela de preços.';
    if (isset($r['valorRecebido']) && (float) $r['valorRecebido'] < (float) $r['valor']) return 'Valor recebido menor que o total.';
    return '';
}

/** Uma cópia cifrada do banco por dia (guarda 14). A chave é chave-backup.bin: leve uma cópia dela para fora da hospedagem. */
function copia_diaria(): void
{
    $pasta = pasta_dados() . '/backups';
    $destino = $pasta . '/painel-' . gmdate('Y-m-d') . '.cifrado';
    if (is_file($destino)) return;
    try {
        if (!is_dir($pasta)) mkdir($pasta, 0700, true);
        $arqChave = pasta_dados() . '/chave-backup.bin';
        if (!is_file($arqChave)) { file_put_contents($arqChave, random_bytes(32), LOCK_EX); chmod($arqChave, 0600); }
        $tmp = $pasta . '/tmp-' . bin2hex(random_bytes(6));
        sql('VACUUM INTO ?', [$tmp]);
        $iv = random_bytes(12);
        $cifrado = openssl_encrypt((string) file_get_contents($tmp), 'aes-256-gcm', (string) file_get_contents($arqChave), OPENSSL_RAW_DATA, $iv, $marca);
        unlink($tmp);
        file_put_contents($destino, $iv . $marca . $cifrado, LOCK_EX);
        foreach (array_slice(array_reverse(glob($pasta . '/painel-*.cifrado')), 14) as $velho) unlink($velho);
    } catch (Throwable $e) {
        error_log('cópia do banco falhou: ' . get_class($e)); // o login não pode parar por isso
    }
}

function limitar_pedidos(): void
{
    $minuto = intdiv(time(), 60);
    $n = sql('INSERT INTO pedidos VALUES (?, ?, 1) ON CONFLICT(ip, minuto) DO UPDATE SET n = n + 1 RETURNING n', [ip(), $minuto])->fetchColumn();
    if ((int) $n === 1) sql('DELETE FROM pedidos WHERE minuto < ?', [$minuto - 1]);
    if ($n > MAX_PEDIDOS_MIN) {
        header('Retry-After: 60');
        responder(429, ['erro' => 'Muitos pedidos. Aguarde um minuto.']);
    }
}

$acao = (string) ($_GET['acao'] ?? '');
$metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$metodoLeituraPublica = in_array($metodo, ['GET', 'HEAD'], true);
$rotaPublica = ($acao === 'faq-dicas' && $metodoLeituraPublica) ||
    (in_array($acao, ['orcamento-publico', 'estado'], true) && $metodoLeituraPublica);
$rotasSemLogin = ['entrar', 'esqueci', 'redefinir', 'sair'];
$corpo = [];
$usuarioAntes = null;

try {
    barrar_ip();
    limitar_pedidos();

    if ($acao === 'faq-dicas' && $metodo === 'HEAD') {
        http_response_code(204);
        exit;
    }

    if (!$rotaPublica) iniciar_sessao();

    if ($metodo === 'POST') {
        // Só o próprio painel envia este cabeçalho; outro site não consegue sem permissão CORS (não concedida).
        if (($_SERVER['HTTP_X_CHAVEIRO'] ?? '') !== '1') responder(403, ['erro' => 'Pedido recusado.']);
        $origem = $_SERVER['HTTP_ORIGIN'] ?? '';
        if ($origem !== '' && parse_url($origem, PHP_URL_HOST) !== parse_url('http://' . ($_SERVER['HTTP_HOST'] ?? ''), PHP_URL_HOST)) {
            responder(403, ['erro' => 'Origem não permitida.']);
        }

        if (!in_array($acao, $rotasSemLogin, true)) $usuarioAntes = exigir_usuario();
        $limiteCorpo = $usuarioAntes === null ? MAX_CORPO_SEM_LOGIN : MAX_CORPO;
        if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > $limiteCorpo) responder(413, ['erro' => 'Arquivo grande demais.']);
        $textoCorpo = file_get_contents('php://input', false, null, 0, $limiteCorpo + 1);
        if ($textoCorpo === false) responder(400, ['erro' => 'Não foi possível ler o pedido.']);
        if (strlen($textoCorpo) > $limiteCorpo) responder(413, ['erro' => 'Arquivo grande demais.']);
        $corpo = json_decode($textoCorpo, true);
        if (!is_array($corpo)) responder(400, ['erro' => 'Pedido inválido.']);
    }

    if ($acao === 'faq-dicas' && $metodo === 'GET') {
        $linha = sql('SELECT valor FROM dados WHERE chave = ?', ['chaveiro_faq_dicas_v1'])->fetchColumn();
        if ($linha === false) responder(200, ['conteudo' => null]);
        if (!faq_dicas_valido((string) $linha)) responder(500, ['erro' => 'O conteúdo de FAQ e dicas está inválido.']);
        responder(200, ['conteudo' => json_decode((string) $linha, true)]);
    }

    if ($acao === 'orcamento-publico' && $metodo === 'GET') {
        $codigo = (string) ($_GET['c'] ?? '');
        $lista = json_decode((string) sql("SELECT valor FROM dados WHERE chave = 'chaveiro_orcamentos_v2'")->fetchColumn(), true);
        foreach (preg_match('/^[a-f0-9]{32}$/', $codigo) && is_array($lista) ? $lista : [] as $o) {
            if (!hash_equals((string) ($o['codigo'] ?? ''), $codigo)) continue;
            // o link vale até a validade do orçamento (sem validade: 30 dias depois de criado)
            $limite = !empty($o['validade']) ? (string) $o['validade'] : date('Y-m-d', strtotime(substr((string) ($o['criadoEm'] ?? ''), 0, 10) . ' +30 days'));
            if (date('Y-m-d') > $limite) responder(410, ['erro' => 'Este orçamento venceu. Peça um novo ao Chaveiro Senador.']);
            // só o que o cliente precisa ver: nenhum dado pessoal sai daqui
            $item = static fn (array $i): array => ['descricao' => (string) ($i['descricao'] ?? ''), 'categoria' => (string) ($i['categoria'] ?? ''), 'qtd' => $i['qtd'] ?? 1, 'valor' => $i['valor'] ?? 0];
            responder(200, ['orcamento' => ['numero' => $o['numero'] ?? 0, 'criadoEm' => $o['criadoEm'] ?? '', 'validade' => $o['validade'] ?? '',
                'observacoes' => (string) ($o['observacoes'] ?? ''), 'total' => $o['total'] ?? 0,
                'itens' => array_map($item, array_merge($o['produtos'] ?? [], $o['extras'] ?? []))]]);
        }
        responder(404, ['erro' => 'Orçamento não encontrado.']);
    }

    if ($acao === 'estado' && $metodo === 'GET') {
        if (sem_usuarios()) codigo_instalacao();
        responder(200, ['servidor' => true, 'instalado' => !sem_usuarios()]);
    }

    if ($acao === 'entrar' && $metodo === 'POST') {
        $login = strtolower(trim((string) ($corpo['login'] ?? '')));
        $senha = (string) ($corpo['senha'] ?? '');
        if ($login === '' || strlen($login) > 30 || $senha === '' || strlen($senha) > 128) responder(400, ['erro' => 'Informe usuário e senha.']);
        if (!reservar_tentativa($login, [['login = ? AND ip = ?', [$login, ip()], MAX_FALHAS], ['login = ?', [$login], MAX_FALHAS_LOGIN]])) {
            registrar($login, 'LOGIN_BLOQUEADO');
            header('Retry-After: ' . BLOQUEIO_S);
            responder(429, ['erro' => 'Muitas tentativas. Aguarde 30 minutos.']);
        }
        if (sem_usuarios() && $login === 'admin' && hash_equals(codigo_instalacao(), $senha)) {
            sql('INSERT INTO usuarios (id, login, nome, perfil, senha, ativo, trocar, criado) VALUES (?, ?, ?, ?, ?, 1, 1, ?)',
                [bin2hex(random_bytes(8)), 'admin', 'Administrador', 'admin', password_hash($senha, PASSWORD_DEFAULT), gmdate('c')]);
            @unlink(pasta_dados() . '/codigo-instalacao.txt');
        }
        $u = sql('SELECT * FROM usuarios WHERE login = ?', [$login])->fetch();
        // confere um hash mesmo sem usuário, para o tempo de resposta não revelar se o login existe
        $hash = $u ? $u['senha'] : hash_falso();
        if (!password_verify($senha, $hash) || !$u || !$u['ativo']) {
            registrar($login, 'LOGIN_FALHA');
            if ((int) sql('SELECT COUNT(*) FROM falhas WHERE ip = ?', [ip()])->fetchColumn() >= MAX_FALHAS_IP) {
                sql('INSERT OR REPLACE INTO ips_barrados VALUES (?, ?, ?)', [ip(), time() + BLOQUEIO_IP_S, 'muitas senhas erradas']);
                registrar($login, 'IP_BARRADO_AUTOMATICO');
            }
            responder(401, ['erro' => 'Usuário ou senha inválidos.']);
        }
        $t = sql('SELECT * FROM totp WHERE id = ? AND ativo = 1', [$u['id']])->fetch();
        if ($t) {
            $codigo = (string) ($corpo['codigo'] ?? '');
            if ($codigo === '') responder(401, ['erro' => 'Digite o código do aplicativo autenticador.', 'precisa2fa' => true]);
            if (!totp_confere($t, $codigo)) {
                registrar($login, 'LOGIN_FALHA', 'código de verificação');
                responder(401, ['erro' => 'Código inválido ou já usado.', 'precisa2fa' => true]);
            }
        }
        sql('DELETE FROM falhas WHERE login = ? AND ip = ?', [$login, ip()]);
        sql('UPDATE usuarios SET ultimo = ? WHERE id = ?', [gmdate('c'), $u['id']]);
        abrir_sessao($u);
        registrar($login, 'LOGIN_OK');
        copia_diaria();
        responder(200, ['usuario' => publico($u)]);
    }

    // Esqueci a senha: o código vai para um arquivo que só o dono da hospedagem consegue abrir.
    $arqRec = pasta_dados() . '/codigo-recuperacao.txt';
    $codigoValido = static fn (): bool => is_file($arqRec) && time() - filemtime($arqRec) < 1800;
    if ($acao === 'esqueci' && $metodo === 'POST') {
        clearstatcache();
        if (!sem_usuarios() && !$codigoValido()) {
            file_put_contents($arqRec, bin2hex(random_bytes(8)) . "\n", LOCK_EX);
            @chmod($arqRec, 0600);
            registrar('-', 'RECUPERACAO_PEDIDA');
        }
        responder(200, ['ok' => true]);
    }

    if ($acao === 'redefinir' && $metodo === 'POST') {
        $login = strtolower(trim((string) ($corpo['login'] ?? '')));
        $nova = (string) ($corpo['nova'] ?? '');
        $codigo = preg_replace('/[^0-9a-f]/', '', strtolower((string) ($corpo['codigo'] ?? '')));
        if ($login === '' || strlen($login) > 30) responder(400, ['erro' => 'Informe o usuário.']);
        if ($erro = senha_fraca($nova, $login)) responder(422, ['erro' => $erro]);
        if (!reservar_tentativa('rec:' . $login, [
            ['ip = ? AND login = ?', [ip(), 'rec:' . $login], MAX_FALHAS],
            ['login = ?', ['rec:' . $login], MAX_FALHAS_RECUPERAR],
        ])) {
            responder(429, ['erro' => 'Muitas tentativas. Aguarde 30 minutos.']);
        }
        clearstatcache();
        $u = sql("SELECT * FROM usuarios WHERE login = ? AND perfil = 'admin' AND ativo = 1", [$login])->fetch();
        if (!$u || !$codigoValido() || !hash_equals(trim((string) file_get_contents($arqRec)), (string) $codigo)) {
            registrar($login, 'RECUPERACAO_FALHA');
            responder(401, ['erro' => 'Usuário ou código inválido.']);
        }
        @unlink($arqRec);
        sql('DELETE FROM totp WHERE id = ?', [$u['id']]); // quem lê o arquivo da hospedagem também recupera um celular perdido
        // sobe a versão: encerra sessões abertas
        sql('UPDATE usuarios SET senha = ?, trocar = 0, sessao = sessao + 1 WHERE id = ?', [password_hash($nova, PASSWORD_DEFAULT), $u['id']]);
        sql('DELETE FROM falhas WHERE login IN (?, ?)', [$login, 'rec:' . $login]);
        registrar($login, 'SENHA_ALTERADA', 'esqueci a senha');
        responder(200, ['ok' => true]);
    }

    if ($acao === 'sair' && $metodo === 'POST') {
        if (isset($_SESSION['id'])) registrar((string) sql('SELECT login FROM usuarios WHERE id = ?', [$_SESSION['id']])->fetchColumn(), 'SAIU');
        $_SESSION = [];
        session_destroy();
        responder(200, ['ok' => true]);
    }

    $eu = $usuarioAntes ?? exigir_usuario();
    $admin = $eu['perfil'] === 'admin';

    if ($acao === '2fa') {
        if (!$admin) { registrar($eu['login'], 'ACESSO_NEGADO', '2fa'); responder(403, ['erro' => 'Sem permissão.']); }
        $t = sql('SELECT * FROM totp WHERE id = ?', [$eu['id']])->fetch();
        $ligado = $t && $t['ativo'];
        if ($metodo === 'GET') responder(200, ['ativo' => (bool) $ligado]);
        $op = (string) ($corpo['op'] ?? '');
        $codigo = (string) ($corpo['codigo'] ?? '');
        if (!reservar_tentativa('2fa:' . $eu['login'], [['login = ?', ['2fa:' . $eu['login']], MAX_FALHAS]])) responder(429, ['erro' => 'Muitas tentativas. Aguarde 30 minutos.']);
        $liberar = static fn () => sql('DELETE FROM falhas WHERE login = ?', ['2fa:' . $eu['login']]);
        if ($op === 'ativar') {
            if ($ligado || !$t || !totp_confere($t, $codigo)) responder(401, ['erro' => 'Código inválido. Confira o relógio do celular.']);
            $codigos = array_map(static fn () => bin2hex(random_bytes(5)), range(1, 8));
            sql('UPDATE totp SET ativo = 1, reserva = ? WHERE id = ?', [json_encode(array_map(static fn ($c) => hash('sha256', $c), $codigos)), $eu['id']]);
            $liberar();
            registrar($eu['login'], 'DUAS_ETAPAS_LIGADA');
            responder(200, ['reserva' => $codigos]);
        }
        if (!password_verify((string) ($corpo['senha'] ?? ''), $eu['senha'])) responder(401, ['erro' => 'Senha incorreta.']);
        if ($op === 'iniciar') {
            $liberar();
            if ($ligado) responder(409, ['erro' => 'A verificação já está ligada.']);
            $segredo = '';
            for ($i = 0; $i < 32; $i++) $segredo .= BASE32[random_int(0, 31)];
            sql("INSERT OR REPLACE INTO totp (id, segredo, ativo, ultimo, reserva) VALUES (?, ?, 0, 0, '[]')", [$eu['id'], $segredo]);
            responder(200, ['segredo' => $segredo, 'uri' => 'otpauth://totp/Chaveiro%20Senador:' . rawurlencode($eu['login']) . '?secret=' . $segredo . '&issuer=Chaveiro%20Senador']);
        }
        if ($op === 'desativar') {
            if (!$ligado || !totp_confere($t, $codigo)) responder(401, ['erro' => 'Código inválido ou já usado.']);
            sql('DELETE FROM totp WHERE id = ?', [$eu['id']]);
            $liberar();
            registrar($eu['login'], 'DUAS_ETAPAS_DESLIGADA');
            responder(200, ['ok' => true]);
        }
        responder(400, ['erro' => 'Pedido inválido.']);
    }

    if ($acao === 'conferir-senha' && $metodo === 'POST') {
        responder(200, ['ok' => password_verify((string) ($corpo['senha'] ?? ''), $eu['senha'])]);
    }

    if ($acao === 'minha-senha' && $metodo === 'POST') {
        $nova = (string) ($corpo['nova'] ?? '');
        if (!$eu['trocar'] && !password_verify((string) ($corpo['atual'] ?? ''), $eu['senha'])) responder(403, ['erro' => 'Senha atual incorreta.']);
        if ($erro = senha_fraca($nova, $eu['login'])) responder(422, ['erro' => $erro]);
        if (password_verify($nova, $eu['senha'])) responder(422, ['erro' => 'A nova senha deve ser diferente da atual.']);
        // sobe a versão: encerra as outras sessões deste usuário
        sql('UPDATE usuarios SET senha = ?, trocar = 0, sessao = sessao + 1 WHERE id = ?', [password_hash($nova, PASSWORD_DEFAULT), $eu['id']]);
        abrir_sessao(sql('SELECT * FROM usuarios WHERE id = ?', [$eu['id']])->fetch());
        registrar($eu['login'], 'SENHA_ALTERADA');
        responder(200, ['ok' => true]);
    }

    if ($eu['trocar']) responder(403, ['erro' => 'Troque a senha antes de continuar.', 'trocarSenha' => true]);

    if ($acao === 'usuarios' && $metodo === 'GET') {
        $todos = array_map('publico', sql('SELECT * FROM usuarios ORDER BY criado')->fetchAll());
        responder(200, ['usuarios' => $admin ? $todos : [publico($eu)]]);
    }

    if ($acao === 'usuarios' && $metodo === 'POST') {
        if (!$admin) responder(403, ['erro' => 'Sem permissão.']);
        $lista = $corpo['usuarios'] ?? null;
        if (!is_array($lista) || count($lista) > 200) responder(400, ['erro' => 'Lista inválida.']);
        $pdo = banco();
        $pdo->exec('BEGIN IMMEDIATE');
        $antes = [];
        foreach (sql('SELECT * FROM usuarios')->fetchAll() as $u) $antes[$u['id']] = $u;
        $ids = [];
        $logins = [];
        foreach ($lista as $n) {
            $id = (string) ($n['id'] ?? '');
            $login = strtolower(trim((string) ($n['login'] ?? '')));
            $nome = trim((string) ($n['nome'] ?? ''));
            if (!preg_match('/^[A-Za-z0-9_-]{4,40}$/', $id) || !preg_match('/^[a-z0-9._-]{3,30}$/', $login) || strlen($nome) < 3 || strlen($nome) > 120) {
                $pdo->exec('ROLLBACK');
                responder(422, ['erro' => 'Dados de usuário inválidos.']);
            }
            if (isset($logins[$login]) && $logins[$login] !== $id) {
                $pdo->exec('ROLLBACK');
                responder(409, ['erro' => 'Este login aparece em mais de um usuário.']);
            }
            $ocupado = sql('SELECT id FROM usuarios WHERE login = ?', [$login])->fetchColumn();
            if ($ocupado !== false && (string) $ocupado !== $id) {
                $pdo->exec('ROLLBACK');
                responder(409, ['erro' => 'Este login já está sendo usado por outro usuário.']);
            }
            $logins[$login] = $id;
            $perfil = ($n['perfil'] ?? '') === 'admin' ? 'admin' : 'operador';
            $ativo = ($n['ativo'] ?? true) === false ? 0 : 1;
            $velho = $antes[$id] ?? null;
            $nova = isset($n['novaSenha']) ? (string) $n['novaSenha'] : '';
            if ($nova !== '' && ($erro = senha_fraca($nova, $login))) { $pdo->exec('ROLLBACK'); responder(422, ['erro' => $erro]); }
            if (!$velho && $nova === '') { $pdo->exec('ROLLBACK'); responder(422, ['erro' => 'Usuário novo sem senha.']); }
            $hash = $nova !== '' ? password_hash($nova, PASSWORD_DEFAULT) : $velho['senha'];
            $trocar = !empty($n['trocarSenha']) ? 1 : 0;
            if ($id === $eu['id']) { $perfil = 'admin'; $ativo = 1; $trocar = 0; } // ninguém tira o próprio acesso
            $muda = $velho && ($nova !== '' || !$ativo || $perfil !== $velho['perfil']);
            $sessao = $velho ? (int) $velho['sessao'] + ($muda && $id !== $eu['id'] ? 1 : 0) : 1;
            sql('INSERT OR REPLACE INTO usuarios (id, login, nome, perfil, senha, ativo, trocar, sessao, criado, ultimo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [$id, $login, $nome, $perfil, $hash, $ativo, $trocar, $sessao, $velho['criado'] ?? gmdate('c'), $velho['ultimo'] ?? null]);
            $ids[] = $id;
        }
        $mudancas = [];
        foreach (sql('SELECT * FROM usuarios')->fetchAll() as $u) {
            $v = $antes[$u['id']] ?? null;
            if (!in_array((string) $u['id'], $ids, true)) { $mudancas[] = 'removeu ' . $u['login']; continue; }
            if (!$v) $mudancas[] = 'criou ' . $u['login'] . ' (' . $u['perfil'] . ')';
            elseif ($v['perfil'] !== $u['perfil'] || $v['ativo'] != $u['ativo'] || $v['senha'] !== $u['senha']) {
                $mudancas[] = $u['login'] . ': ' . $v['perfil'] . '/' . ($v['ativo'] ? 'ativo' : 'inativo') . ' → ' . $u['perfil'] . '/' . ($u['ativo'] ? 'ativo' : 'inativo') . ($v['senha'] !== $u['senha'] ? ', senha trocada' : '');
            }
        }
        foreach (array_keys($antes) as $id) if (!in_array((string) $id, $ids, true) && (string) $id !== $eu['id']) sql('DELETE FROM usuarios WHERE id = ?', [$id]);
        $pdo->exec('COMMIT');
        if ($mudancas) registrar($eu['login'], 'USUARIOS_ALTERADOS', implode('; ', $mudancas));
        responder(200, ['ok' => true]);
    }

    if ($acao === 'publicar-catalogo' && $metodo === 'POST') {
        if (!$admin) responder(403, ['erro' => 'Sem permissão.']);
        $html = $corpo['html'] ?? null;
        if (!is_string($html) || strlen($html) > 20 * 1024 * 1024 || stripos(substr($html, 0, 200), '<!doctype html') === false) responder(422, ['erro' => 'Catálogo inválido.']);
        file_put_contents(pasta_dados() . '/catalogo-publicado.html', $html, LOCK_EX);
        registrar($eu['login'], 'CATALOGO_PUBLICADO');
        responder(200, ['ok' => true]);
    }

    if ($acao === 'seguranca') {
        if (!$admin) { registrar($eu['login'], 'ACESSO_NEGADO', 'seguranca'); responder(403, ['erro' => 'Sem permissão.']); }
        if ($metodo === 'POST') {
            $op = (string) ($corpo['op'] ?? '');
            $alvo = (string) ($corpo['ip'] ?? '');
            if ($op !== 'somente' && !filter_var($alvo, FILTER_VALIDATE_IP)) responder(422, ['erro' => 'Endereço IP inválido.']);
            if ($op === 'barrar') {
                if ($alvo === ip()) responder(422, ['erro' => 'Você não pode barrar o seu próprio endereço.']);
                sql('INSERT OR REPLACE INTO ips_barrados VALUES (?, 0, ?)', [$alvo, 'barrado por ' . $eu['login']]);
            } elseif ($op === 'liberar') {
                sql('DELETE FROM ips_barrados WHERE ip = ?', [$alvo]); sql('DELETE FROM falhas WHERE ip = ?', [$alvo]);
            } elseif ($op === 'autorizar') {
                sql('INSERT OR REPLACE INTO ips_autorizados VALUES (?, ?)', [$alvo, substr(trim((string) ($corpo['nome'] ?? '')), 0, 60)]);
            } elseif ($op === 'desautorizar') {
                if ($alvo === ip() && somente_autorizados()) responder(422, ['erro' => 'Desligue a restrição antes de remover o seu endereço.']);
                sql('DELETE FROM ips_autorizados WHERE ip = ?', [$alvo]);
            } elseif ($op === 'somente') {
                $ligar = !empty($corpo['ligado']);
                if ($ligar) sql('INSERT OR IGNORE INTO ips_autorizados VALUES (?, ?)', [ip(), 'computador de ' . $eu['login']]);
                sql("INSERT OR REPLACE INTO config VALUES ('somente_autorizados', ?)", [$ligar ? '1' : '0']);
            } else responder(400, ['erro' => 'Operação desconhecida.']);
            registrar($eu['login'], 'SEGURANCA_' . strtoupper($op), $op === 'somente' ? (empty($corpo['ligado']) ? 'desligado' : 'ligado') : $alvo);
        }
        responder(200, ['meuIp' => ip(), 'somente' => somente_autorizados(), 'integro' => cadeia_integra(),
            'autorizados' => sql('SELECT * FROM ips_autorizados')->fetchAll(), 'barrados' => sql('SELECT * FROM ips_barrados')->fetchAll(),
            'registro' => sql('SELECT quando, usuario, ip, navegador, acao, detalhe FROM registro ORDER BY rowid DESC LIMIT 300')->fetchAll()]);
    }

    $pode = static fn (string $nivel): bool => $nivel === 'operador' || $admin;

    if ($acao === 'dados' && $metodo === 'GET') {
        $saida = [];
        foreach (sql('SELECT * FROM dados')->fetchAll() as $d) {
            if (isset(CHAVES[$d['chave']]) && $pode(CHAVES[$d['chave']][0])) {
                $valor = !$admin && $d['chave'] === 'est_historico' ? historico_operador($d['valor']) : $d['valor'];
                $saida[$d['chave']] = ['valor' => $valor, 'versao' => (int) $d['versao']];
            }
        }
        responder(200, ['dados' => (object) $saida]);
    }

    if ($acao === 'dados' && $metodo === 'POST') {
        $chave = (string) ($corpo['chave'] ?? '');
        $valor = $corpo['valor'] ?? null;
        if (!isset(CHAVES[$chave])) responder(400, ['erro' => 'Chave desconhecida.']);
        if (!$pode(CHAVES[$chave][1])) { registrar($eu['login'], 'ACESSO_NEGADO', $chave); responder(403, ['erro' => 'Sem permissão.']); }
        if (!is_string($valor) || (json_decode($valor) === null && $valor !== 'null')) responder(422, ['erro' => 'Conteúdo inválido.']);
        if ($chave === 'chaveiro_faq_dicas_v1' && !faq_dicas_valido($valor)) responder(422, ['erro' => 'Categorias e itens inválidos. Confira os campos e tente novamente.']);
        $pdo = banco();
        $pdo->exec('BEGIN IMMEDIATE');
        $atual = sql('SELECT * FROM dados WHERE chave = ?', [$chave])->fetch();
        $versao = $atual ? (int) $atual['versao'] : 0;
        if ((int) ($corpo['versao'] ?? -1) !== $versao) {
            $pdo->exec('ROLLBACK');
            $valorAtual = $atual['valor'] ?? null;
            if (!$admin && $chave === 'est_historico' && $valorAtual !== null) $valorAtual = historico_operador($valorAtual);
            responder(409, ['erro' => 'Alterado em outro computador.', 'valor' => $valorAtual, 'versao' => $versao]);
        }
        if (!$admin && $chave === 'est_historico') {
            $antes = por_id($atual['valor'] ?? null);
            $depois = por_id($valor);
            if ($antes === null || $depois === null) {
                $pdo->exec('ROLLBACK');
                responder(422, ['erro' => 'Histórico inválido.']);
            }
            $completo = $depois + array_diff_key($antes, $depois);
            $valor = json_encode(array_values($completo), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            if ($valor === false) {
                $pdo->exec('ROLLBACK');
                responder(422, ['erro' => 'Não foi possível salvar o histórico.']);
            }
        }
        if (!$admin && ($motivo = regra_operador($chave, $atual['valor'] ?? null, $valor))) {
            $pdo->exec('ROLLBACK');
            registrar($eu['login'], 'ACESSO_NEGADO', $chave);
            responder(403, ['erro' => $motivo]);
        }
        if (!$admin && in_array($chave, ['est_patio', 'est_historico', 'chaveiro_orcamentos_v2'], true)) {
            $antes = por_id($atual['valor'] ?? null) ?? [];
            foreach (por_id($valor) ?? [] as $id => $registro) {
                if (($antes[$id] ?? null) === $registro || !($motivo = registro_invalido($chave, $registro))) continue;
                $pdo->exec('ROLLBACK');
                registrar($eu['login'], 'DADOS_RECUSADOS', $chave . ': ' . $motivo);
                responder(422, ['erro' => $motivo]);
            }
        }
        sql('INSERT OR REPLACE INTO dados VALUES (?, ?, ?)', [$chave, $valor, $versao + 1]);
        $pdo->exec('COMMIT');
        registrar($eu['login'], 'DADOS_GRAVADOS', $chave);
        responder(200, ['versao' => $versao + 1]);
    }

    responder(404, ['erro' => 'Ação inexistente.']);
} catch (Throwable $e) {
    error_log('painel: ' . $e->getMessage());
    responder(500, ['erro' => 'Erro no servidor.']);
}
