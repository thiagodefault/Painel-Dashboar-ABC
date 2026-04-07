<?php
require 'db.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

if ($method === 'GET') {
    if ($action === 'checkFreteGlobal') {
        // Busca todos os pedidos no banco com frete cobrado > 0 e retorna a contagem por id_pedido_mestre ou id global
        // Para que o frontend cruze essa informação com o mês atual e identifique duplicatas reais.
        try {
            // Conta quantas vezes cada pedido ou mestre teve frete cobrado na base inteira
            $sql = "
                SELECT COALESCE(NULLIF(id_pedido_mestre, ''), id) as chave_pedido, 
                       COUNT(*) as qtd_cobrancas_banco,
                       SUM(custo_frete_real) as total_frete_real,
                       SUM(frete) as total_frete_cobrado
                FROM pedidos 
                WHERE frete > 0 OR custo_frete_real > 0 OR custo_total_logistico > 0
                GROUP BY COALESCE(NULLIF(id_pedido_mestre, ''), id)
            ";
            $stmt = $pdo->query($sql);
            $cobrancas = $stmt->fetchAll();
            
            // Retorna um mapa onde a chave é o ID do pedido/mestre e o valor são os consolidados globais
            $mapa = [];
            foreach ($cobrancas as $c) {
                $mapa[$c['chave_pedido']] = [
                    'qtd_cobrancas_banco' => (int)$c['qtd_cobrancas_banco'],
                    'total_frete_real' => (float)$c['total_frete_real'],
                    'total_frete_cobrado' => (float)$c['total_frete_cobrado']
                ];
            }
            
            echo json_encode($mapa);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['error' => $e->getMessage()]);
        }
    }
}
?>
