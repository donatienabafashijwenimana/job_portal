<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';

function schema_column_exists(PDO $pdo, string $table, string $column): bool
{
    $statement = $pdo->prepare('SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?');
    $statement->execute([$table, $column]);
    return (int) $statement->fetchColumn() > 0;
}

function schema_index_exists(PDO $pdo, string $table, string $index): bool
{
    $statement = $pdo->prepare('SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?');
    $statement->execute([$table, $index]);
    return (int) $statement->fetchColumn() > 0;
}

function migrate_database(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS password_reset_tokens (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT UNSIGNED NOT NULL,
        token_hash CHAR(64) NOT NULL UNIQUE,
        expires_at DATETIME NOT NULL,
        used_at DATETIME NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_password_reset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_password_reset_user (user_id, used_at, expires_at)
    ) ENGINE=InnoDB");

    if (schema_column_exists($pdo, 'documents', 'application_id')) {
        try {
            $pdo->exec('ALTER TABLE documents DROP FOREIGN KEY fk_documents_application');
        } catch (PDOException $ignored) {
            // The foreign key may already have been removed.
        }
        if (schema_index_exists($pdo, 'documents', 'fk_documents_application')) {
            $pdo->exec('ALTER TABLE documents DROP INDEX fk_documents_application');
        }
        $pdo->exec('ALTER TABLE documents DROP COLUMN application_id');
    }

    if (schema_column_exists($pdo, 'applications', 'cv_document_id')) {
        try {
            $pdo->exec('ALTER TABLE applications DROP FOREIGN KEY fk_applications_cv');
        } catch (PDOException $ignored) {
            // The foreign key may already have been removed.
        }
        if (schema_index_exists($pdo, 'applications', 'fk_applications_cv')) {
            $pdo->exec('ALTER TABLE applications DROP INDEX fk_applications_cv');
        }
        $pdo->exec('ALTER TABLE applications DROP COLUMN cv_document_id');
    }

    foreach ([
        'salary_min' => 'DECIMAL(14,2) NOT NULL DEFAULT 0',
        'salary_max' => 'DECIMAL(14,2) NOT NULL DEFAULT 0',
        'currency' => "VARCHAR(10) NOT NULL DEFAULT 'RWF'",
        'salary_frequency' => "VARCHAR(40) NOT NULL DEFAULT 'Monthly'",
    ] as $column => $definition) {
        if (!schema_column_exists($pdo, 'saved_jobs', $column)) {
            $pdo->exec('ALTER TABLE saved_jobs ADD COLUMN `' . $column . '` ' . $definition);
        }
    }
    $pdo->exec('UPDATE saved_jobs s INNER JOIN jobs j ON j.id = s.job_id SET s.salary_min = j.salary_min, s.salary_max = j.salary_max, s.currency = j.currency, s.salary_frequency = j.salary_frequency');

    $uniqueIndustry = $pdo->query("SELECT INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'employers' AND COLUMN_NAME = 'industry' AND NON_UNIQUE = 0 AND INDEX_NAME <> 'PRIMARY' GROUP BY INDEX_NAME HAVING COUNT(*) = 1")->fetchAll(PDO::FETCH_COLUMN);
    foreach ($uniqueIndustry as $index) {
        $safeIndex = str_replace('`', '``', (string) $index);
        $pdo->exec('ALTER TABLE employers DROP INDEX `' . $safeIndex . '`');
    }
}

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("CLI only\n");
}

if (basename(__FILE__) === basename($_SERVER['SCRIPT_FILENAME'] ?? '')) {
    migrate_database(db());
    echo "Database migration complete.\n";
}
