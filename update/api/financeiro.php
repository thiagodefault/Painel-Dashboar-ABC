<?php
require 'db.php';

$method = $_SERVER['REQUEST_METHOD'];
$type = $_GET['type'] ?? ''; // 'contas_pagar' or 'recebimentos'

if (!in_array($type, ['contas_pagar', 'recebimentos'])) {
    http_response_code(400);
    echo json_encode(['error' => 'Invalid type']);
    exit;
}

if ($method === 'GET') {
    $stmt = $pdo->query("SELECT * FROM $type");
    $data = $stmt->fetchAll();
    
    // Cast "pago" and "recebido" back to boolean for frontend compatibility
    foreach ($data as &$row) {
        if ($type === 'contas_pagar') $row['pago'] = (bool)$row['pago'];
        if ($type === 'recebimentos') $row['recebido'] = (bool)$row['recebido'];
        
        // Ensure numbers are numbers
        $row['valor'] = (float)$row['valor'];
    }
    
    echo json_encode($data);
} elseif ($method === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        echo json_encode(['error' => 'Invalid array input']);
        exit;
    }
    
    $pdo->beginTransaction();
    try {
        $pdo->query("TRUNCATE TABLE $type");
        
        if (!empty($input)) {
            if ($type === 'contas_pagar') {
                $stmt = $pdo->prepare("INSERT INTO contas_pagar (id, data_cadastro, data_pagamento, beneficiario, valor, pago) VALUES (?, ?, ?, ?, ?, ?)");
                foreach ($input as $row) {
                    $stmt->execute([$row['id'], $row['dataCadastro'] ?? '', $row['dataPagamento'] ?? '', $row['beneficiario'] ?? '', $row['valor'] ?? 0, (int)($row['pago'] ?? 0)]);
                }
            } else {
                $stmt = $pdo->prepare("INSERT INTO recebimentos (id, data_cadastro, data_recebimento, origem, valor, recebido) VALUES (?, ?, ?, ?, ?, ?)");
                foreach ($input as $row) {
                    $stmt->execute([$row['id'], $row['dataCadastro'] ?? '', $row['dataRecebimento'] ?? '', $row['origem'] ?? '', $row['valor'] ?? 0, (int)($row['recebido'] ?? 0)]);
                }
            }
        }
        
        $pdo->commit();
        echo json_encode(['success' => true]);
    } catch (Exception $e) {
        $pdo->rollBack();
        http_response_code(500);
        echo json_encode(['error' => $e->getMessage()]);
    }
}
?>
