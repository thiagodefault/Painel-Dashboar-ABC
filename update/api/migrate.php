<?php
require 'db.php';

header('Content-Type: application/json');

$queries = [
    // Ensure new columns exist on pedidos table
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS margem_inicial DECIMAL(10,2) DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS qtd_cobrancas_frete INT DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS origem_margem_cancelado VARCHAR(50);",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS custo_frete_real DECIMAL(10,2) DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS custo_rota DECIMAL(10,2) DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS custo_total_logistico DECIMAL(10,2) DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS peso_real DECIMAL(10,2) DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS credito_montagens DECIMAL(10,2) DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS debito_montagens DECIMAL(10,2) DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS saldo_pedido_logistico DECIMAL(10,2) DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS vazamento_frete DECIMAL(10,2) DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS status_entrega VARCHAR(100);",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS is_divergente BOOLEAN DEFAULT FALSE;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS valor_apoio DECIMAL(10,2) DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS margem_deduzida_cancelamento DECIMAL(10,2) DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS margem_deduzida_devolucao DECIMAL(10,2) DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS is_devolvido BOOLEAN DEFAULT FALSE;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS alerta_frete_duplicado BOOLEAN DEFAULT FALSE;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS peso_kg DECIMAL(10,2) DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS mkt DECIMAL(10,2) DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS cac DECIMAL(10,2) DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS filial VARCHAR(100);",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS status_ocorrencia VARCHAR(100);",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS tipo_ocorrencia VARCHAR(100);",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS cmv DECIMAL(10,2) DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS royalties_cobrados DECIMAL(10,2) DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS taxa_financeira_cobrada DECIMAL(10,2) DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS total_franquia DECIMAL(10,2) DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS total_televendas DECIMAL(10,2) DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS is_cadastro_inconsistente BOOLEAN DEFAULT FALSE;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS usou_credito BOOLEAN DEFAULT FALSE;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS mu_origem_credito VARCHAR(100);",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS frete_consumido BOOLEAN DEFAULT FALSE;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS custo_frete_acumulado DECIMAL(10,2) DEFAULT 0;",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS modalidade_manual VARCHAR(50);",
    "ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS modalidade_autodetect VARCHAR(50);",

    // Ocorrencias Devolucao table (might be missing in earlier deployments)
    "CREATE TABLE IF NOT EXISTS ocorrencias_devolucao (
        id VARCHAR(50) PRIMARY KEY,
        pedido_original_id VARCHAR(100),
        pedido_substituto_id VARCHAR(100),
        diferenca_margem DECIMAL(10,2),
        status_validacao VARCHAR(50) DEFAULT 'PENDENTE',
        mes_referencia_original VARCHAR(7),
        data_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (pedido_original_id) REFERENCES pedidos(id) ON DELETE CASCADE
    );",
    "ALTER TABLE ocorrencias_devolucao ADD COLUMN IF NOT EXISTS valor_estorno_manual DECIMAL(10,2) DEFAULT 0;"
];

$results = [];
$errors = [];

foreach ($queries as $query) {
    try {
        $pdo->exec($query);
        $results[] = "Success: " . substr($query, 0, 80) . "...";
    } catch (PDOException $e) {
        // Some older MySQL/MariaDB versions don't support ADD COLUMN IF NOT EXISTS
        // We'll fallback to executing it and ignoring the "Duplicate column name" error (1060).
        if ($e->getCode() == '42S21' || strpos($e->getMessage(), 'Duplicate column name') !== false) {
             $results[] = "Already exists (Skipped): " . substr($query, 0, 80) . "...";
             continue; // ignore duplicate column error
        }

        // Catch syntax error because of 'IF NOT EXISTS' in ALTER TABLE ADD COLUMN
        if (strpos($e->getMessage(), 'You have an error in your SQL syntax') !== false && strpos($query, 'ADD COLUMN IF NOT EXISTS') !== false) {
            // Strip IF NOT EXISTS and try again
            $fallbackQuery = str_replace('ADD COLUMN IF NOT EXISTS', 'ADD COLUMN', $query);
            try {
                $pdo->exec($fallbackQuery);
                $results[] = "Success (Fallback): " . substr($fallbackQuery, 0, 80) . "...";
            } catch (PDOException $fallbackException) {
                if ($fallbackException->getCode() == '42S21' || strpos($fallbackException->getMessage(), 'Duplicate column name') !== false) {
                    $results[] = "Already exists (Skipped Fallback): " . substr($fallbackQuery, 0, 80) . "...";
                } else {
                    $errors[] = "Error on fallback: " . $fallbackQuery . " -> " . $fallbackException->getMessage();
                }
            }
        } else {
            $errors[] = "Error: " . $query . " -> " . $e->getMessage();
        }
    }
}

echo json_encode([
    'status' => empty($errors) ? 'success' : 'partial_success',
    'message' => 'Migração concluída',
    'results' => $results,
    'errors' => $errors
]);
?>
