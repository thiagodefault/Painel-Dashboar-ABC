<?php
require 'db.php';

echo "Iniciando migração do banco de dados...\n";

try {
    // Check if column exists
    $stmt = $pdo->query("SHOW COLUMNS FROM pedidos LIKE 'modalidade_manual'");
    if ($stmt->rowCount() == 0) {
        $pdo->exec("ALTER TABLE pedidos ADD COLUMN modalidade_manual VARCHAR(50) DEFAULT NULL");
        echo "Coluna 'modalidade_manual' adicionada com sucesso.\n";
    } else {
        echo "A coluna 'modalidade_manual' já existe.\n";
    }

    $stmt = $pdo->query("SHOW COLUMNS FROM pedidos LIKE 'modalidade_autodetect'");
    if ($stmt->rowCount() == 0) {
        $pdo->exec("ALTER TABLE pedidos ADD COLUMN modalidade_autodetect VARCHAR(50) DEFAULT NULL");
        echo "Coluna 'modalidade_autodetect' adicionada com sucesso.\n";
    } else {
        echo "A coluna 'modalidade_autodetect' já existe.\n";
    }

    echo "Migração concluída!";
} catch (Exception $e) {
    echo "Erro durante migração: " . $e->getMessage() . "\n";
}
?>
