<?php
require 'db.php';

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'POST' || $method === 'DELETE') {
    $pdo->beginTransaction();
    try {
        // Drop foreign key constraints by just deleting from child to parent, 
        // or disable foreign key checks temporarily.
        $pdo->query("SET FOREIGN_KEY_CHECKS = 0");
        
        $pdo->query("TRUNCATE TABLE ocorrencias_devolucao");
        $pdo->query("TRUNCATE TABLE historico_ajustes_margem");
        $pdo->query("TRUNCATE TABLE ajustes_extras");
        $pdo->query("TRUNCATE TABLE pedidos");
        $pdo->query("TRUNCATE TABLE meses_referencia");
        $pdo->query("TRUNCATE TABLE recebimentos");
        $pdo->query("TRUNCATE TABLE contas_pagar");
        
        // We only clear staging_data from configuracoes, or we clear all configuracoes?
        // Wait, "Resetar Tudo" could mean wiping config entirely so it loads defaults from front-end.
        // If we truncate configuracoes, getConfig() returns null, which then fallback to front-end defaults.
        $pdo->query("TRUNCATE TABLE configuracoes");

        $pdo->query("SET FOREIGN_KEY_CHECKS = 1");

        $pdo->commit();
        echo json_encode(['success' => true]);
    } catch (Exception $e) {
        $pdo->rollBack();
        http_response_code(500);
        echo json_encode(['error' => $e->getMessage()]);
    }
} else {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
}
?>
