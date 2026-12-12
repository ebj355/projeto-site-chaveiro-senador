-- =====================================================================
-- Chaveiro Senador — tabelas de auditoria e de tentativas de login
-- MySQL 5.7+ / MariaDB 10.3+ (InnoDB, utf8mb4)
-- =====================================================================

CREATE TABLE IF NOT EXISTS audit_log (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    criado_em     DATETIME        NOT NULL,              -- UTC, 'AAAA-MM-DD HH:MM:SS' (entra no hash)
    acao          VARCHAR(64)     NOT NULL,
    usuario       VARCHAR(60)     NOT NULL DEFAULT '',
    detalhes      VARCHAR(500)    NOT NULL DEFAULT '',
    ip            VARCHAR(45)     NOT NULL DEFAULT '',
    hash_anterior CHAR(64)        NOT NULL,
    hash          CHAR(64)        NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_audit_hash (hash),
    KEY idx_audit_criado (criado_em),
    KEY idx_audit_acao (acao),
    KEY idx_audit_usuario (usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- O log só aceita INSERT. Editar ou apagar linha falha, mesmo para quem
-- usa a conta do sistema. (Quem for DBA ainda consegue remover o gatilho:
-- por isso, veja o GRANT mínimo no fim deste arquivo.)
DROP TRIGGER IF EXISTS audit_log_sem_update;
DROP TRIGGER IF EXISTS audit_log_sem_delete;
CREATE TRIGGER audit_log_sem_update BEFORE UPDATE ON audit_log
    FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'audit_log é somente de inserção';
CREATE TRIGGER audit_log_sem_delete BEFORE DELETE ON audit_log
    FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'audit_log é somente de inserção';

CREATE TABLE IF NOT EXISTS login_attempts (
    id        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    usuario   VARCHAR(60)     NOT NULL,
    ip        VARCHAR(45)     NOT NULL DEFAULT '',
    sucesso   TINYINT(1)      NOT NULL DEFAULT 0,
    criado_em DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,   -- relógio do próprio banco
    PRIMARY KEY (id),
    KEY idx_la_usuario (usuario, criado_em),
    KEY idx_la_ip (ip, criado_em)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Ideal: o usuário do banco que o PHP usa NÃO deve ter UPDATE/DELETE no log.
-- Rode com uma conta administrativa (ajuste nome, host e banco):
--   REVOKE ALL PRIVILEGES ON chaveiro.audit_log FROM 'app_chaveiro'@'localhost';
--   GRANT SELECT, INSERT ON chaveiro.audit_log TO 'app_chaveiro'@'localhost';
--   GRANT SELECT, INSERT, DELETE ON chaveiro.login_attempts TO 'app_chaveiro'@'localhost';
