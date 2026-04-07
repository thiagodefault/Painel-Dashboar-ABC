<?php
require 'db.php';

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $stmt = $pdo->query("SELECT valor FROM configuracoes WHERE chave = 'staging_data' LIMIT 1");
    $row = $stmt->fetch();
    if ($row) {
        echo $row['valor']; 
    } else {
        echo json_encode(null);
    }
} elseif ($method === 'POST') {
    $input = file_get_contents('php://input');
    if (!$input) {
        echo json_encode(['error' => 'No data']);
        exit;
    }
    
    $stmt = $pdo->prepare("INSERT INTO configuracoes (chave, valor) VALUES ('staging_data', ?) ON DUPLICATE KEY UPDATE valor = ?");
    $stmt->execute([$input, $input]);
    
    echo json_encode(['success' => true]);
} elseif ($method === 'DELETE') {
    $pdo->query("DELETE FROM configuracoes WHERE chave = 'staging_data'");
    echo json_encode(['success' => true]);
}
?>
