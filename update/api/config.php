<?php
require 'db.php';

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $stmt = $pdo->query("SELECT valor FROM configuracoes WHERE chave = 'app_config' LIMIT 1");
    $row = $stmt->fetch();
    if ($row) {
        echo $row['valor']; // Already a JSON string
    } else {
        echo json_encode(null);
    }
} elseif ($method === 'POST') {
    $input = file_get_contents('php://input');
    if (!$input) {
        echo json_encode(['error' => 'No data']);
        exit;
    }
    
    // Upsert equivalent
    $stmt = $pdo->prepare("INSERT INTO configuracoes (chave, valor) VALUES ('app_config', ?) ON DUPLICATE KEY UPDATE valor = ?");
    $stmt->execute([$input, $input]);
    
    echo json_encode(['success' => true]);
}
?>
