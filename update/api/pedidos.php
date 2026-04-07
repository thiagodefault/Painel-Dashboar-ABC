<?php
require 'db.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

if ($method === 'GET') {
    if ($action === 'history') {
        $history = ['meses' => []];
        $stmtMeses = $pdo->query("SELECT * FROM meses_referencia ORDER BY mes_referencia DESC");
        $meses = $stmtMeses->fetchAll();
        
        foreach ($meses as $mesData) {
            $mesRef = $mesData['mes_referencia'];
            
            // Get Pedidos
            $stmtP = $pdo->prepare("SELECT * FROM pedidos WHERE mes_referencia = ?");
            $stmtP->execute([$mesRef]);
            $pedidos = $stmtP->fetchAll();
            
            $fPedidos = array_map(function($p) {
               return [
                   'id' => $p['id'],
                   'data' => $p['data'],
                   'canal' => $p['canal'],
                   'vendedor' => $p['vendedor'],
                   'total' => (float)$p['total'],
                   'frete' => (float)$p['frete'],
                   'isCancelado' => (bool)$p['is_cancelado'],
                   'isOcorrencia' => (bool)$p['is_ocorrencia'],
                   'idPedidoMestre' => $p['id_pedido_mestre'],
                   'margemInicial' => (float)$p['margem_inicial'],
                   'margemOriginal' => (float)$p['margem_original'],
                   'margemOriginalPct' => (float)$p['margem_original_pct'],
                   'credito' => (float)$p['credito'],
                   'debito' => (float)$p['debito'],
                   'margemAjustada' => (float)$p['margem_ajustada'],
                   'confirmado' => (bool)$p['confirmado'],
                   'qtdCobrancasFrete' => (int)$p['qtd_cobrancas_frete'],
                   'origemMargemCancelado' => $p['origem_margem_cancelado'],
                   'custoFreteReal' => (float)$p['custo_frete_real'],
                   'custoRota' => (float)$p['custo_rota'],
                   'custoTotalLogistico' => (float)$p['custo_total_logistico'],
                   'pesoReal' => (float)$p['peso_real'],
                   'creditoMontagens' => (float)$p['credito_montagens'],
                   'debitoMontagens' => (float)$p['debito_montagens'],
                   'saldoPedidoLogistico' => (float)$p['saldo_pedido_logistico'],
                   'vazamentoFrete' => (float)$p['vazamento_frete'],
                   'statusEntrega' => $p['status_entrega'],
                   'isDivergente' => (bool)$p['is_divergente'],
                   'valorApoio' => (float)$p['valor_apoio'],
                   'margemDeduzidaCancelamento' => (float)$p['margem_deduzida_cancelamento'],
                   'margemDeduzidaDevolucao' => (float)$p['margem_deduzida_devolucao'],
                   'isDevolvido' => (bool)$p['is_devolvido'],
                   'alertaFreteDuplicado' => (bool)$p['alerta_frete_duplicado'],
                   'pesoKg' => (float)$p['peso_kg'],
                   'mkt' => (float)$p['mkt'],
                   'cac' => (float)$p['cac'],
                   'filial' => $p['filial'],
                   'statusOcorrencia' => $p['status_ocorrencia'],
                   'tipoOcorrencia' => $p['tipo_ocorrencia'],
                   'cmv' => (float)$p['cmv'],
                   'freteConsumido' => (bool)$p['frete_consumido'],
                   'custoFreteAcumulado' => (float)$p['custo_frete_acumulado'],
                   'modalidadeManual' => $p['modalidade_manual'],
                   'modalidadeAutodetect' => $p['modalidade_autodetect']
               ];
            }, $pedidos);

            // Get Ajustes
            $stmtA = $pdo->prepare("SELECT * FROM ajustes_extras WHERE mes_referencia = ?");
            $stmtA->execute([$mesRef]);
            $ajustes = $stmtA->fetchAll();
            $fAjustes = array_map(function($a) {
                return [
                    'id' => $a['id'],
                    'descricao' => $a['descricao'],
                    'valor' => (float)$a['valor'],
                    'tipo' => $a['tipo'],
                    'pedidoMU' => $a['pedido_mu'],
                    'data' => $a['data']
                ];
            }, $ajustes);

            // Get Historico Ajustes Margem
            $stmtH = $pdo->prepare("SELECT h.* FROM historico_ajustes_margem h JOIN pedidos p ON h.pedido_id = p.id WHERE p.mes_referencia = ?");
            $stmtH->execute([$mesRef]);
            $historico = $stmtH->fetchAll();
            $fHistorico = array_map(function($h) {
                return [
                    'id' => $h['id'],
                    'pedidoId' => $h['pedido_id'],
                    'valor' => (float)$h['valor'],
                    'tipoAjuste' => $h['tipo_ajuste'],
                    'data' => $h['data'],
                    'usuario' => $h['usuario'],
                    'descricao' => $h['descricao']
                ];
            }, $historico);

            // Get Ocorrencias Devolucao
            $stmtO = $pdo->prepare("SELECT o.* FROM ocorrencias_devolucao o JOIN pedidos p ON o.pedido_original_id = p.id WHERE p.mes_referencia = ?");
            $stmtO->execute([$mesRef]);
            $ocorrencias = $stmtO->fetchAll();
            $fOcorrencias = array_map(function($o) {
                return [
                    'id' => $o['id'],
                    'pedidoOriginalId' => $o['pedido_original_id'],
                    'pedidoSubstitutoId' => $o['pedido_substituto_id'],
                    'diferencaMargem' => (float)$o['diferenca_margem'],
                    'statusValidacao' => $o['status_validacao'],
                    'mesReferenciaOriginal' => $o['mes_referencia_original'],
                    'dataRegistro' => $o['data_registro']
                ];
            }, $ocorrencias);

            $history['meses'][] = [
                'mesReferencia' => $mesRef,
                'pedidos' => $fPedidos,
                'ajustesExtras' => $fAjustes,
                'historicoAjustes' => $fHistorico,
                'ocorrencias' => $fOcorrencias
            ];
        }
        
        echo json_encode($history);
    }
} elseif ($method === 'POST') {
    if ($action === 'saveHistory') {
        $input = json_decode(file_get_contents('php://input'), true);
        if (!$input || !isset($input['mesReferencia'])) {
            http_response_code(400);
            echo json_encode(['error' => 'Invalid data']);
            exit;
        }

        $mesRef = $input['mesReferencia'];
        
        $pdo->beginTransaction();
        try {
            // Upsert Mes
            $stmtMes = $pdo->prepare("INSERT INTO meses_referencia (mes_referencia, data_fechamento) VALUES (?, NOW()) ON DUPLICATE KEY UPDATE data_fechamento = NOW()");
            $stmtMes->execute([$mesRef]);
            
            // Delete existing pedidos/ajustes for this month to replace them
            $stmtDelP = $pdo->prepare("DELETE FROM pedidos WHERE mes_referencia = ?");
            $stmtDelP->execute([$mesRef]);
            
            $stmtDelA = $pdo->prepare("DELETE FROM ajustes_extras WHERE mes_referencia = ?");
            $stmtDelA->execute([$mesRef]);
            
            // Insert Pedidos
            if (!empty($input['pedidos'])) {
                $sqlP = "INSERT INTO pedidos (
                    id, mes_referencia, data, canal, vendedor, total, frete, is_cancelado, is_ocorrencia, id_pedido_mestre,
                    margem_inicial, margem_original, margem_original_pct, credito, debito, margem_ajustada, confirmado, qtd_cobrancas_frete, origem_margem_cancelado,
                    custo_frete_real, custo_rota, custo_total_logistico, peso_real, credito_montagens, debito_montagens,
                    saldo_pedido_logistico, vazamento_frete, status_entrega, is_divergente, valor_apoio,
                    margem_deduzida_cancelamento, margem_deduzida_devolucao, is_devolvido, alerta_frete_duplicado,
                    peso_kg, mkt, cac, filial, status_ocorrencia, tipo_ocorrencia, cmv,
                    frete_consumido, custo_frete_acumulado, modalidade_manual, modalidade_autodetect
                ) VALUES (
                    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?,
                    ?, ?, ?, ?,
                    ?, ?, ?, ?, ?, ?, ?,
                    ?, ?, ?, ?
                )";
                $stmtP = $pdo->prepare($sqlP);
                foreach ($input['pedidos'] as $p) {
                    $stmtP->execute([
                        $p['id'] ?? uniqid(),
                        $mesRef,
                        $p['data'] ?? '',
                        $p['canal'] ?? '',
                        $p['vendedor'] ?? '',
                        $p['total'] ?? 0,
                        $p['frete'] ?? 0,
                        (int)($p['isCancelado'] ?? 0),
                        (int)($p['isOcorrencia'] ?? 0),
                        $p['idPedidoMestre'] ?? '',
                        $p['margemInicial'] ?? 0,
                        $p['margemOriginal'] ?? 0,
                        $p['margemOriginalPct'] ?? 0,
                        $p['credito'] ?? 0,
                        $p['debito'] ?? 0,
                        $p['margemAjustada'] ?? 0,
                        (int)($p['confirmado'] ?? 0),
                        (int)($p['qtdCobrancasFrete'] ?? 0),
                        $p['origemMargemCancelado'] ?? '',
                        $p['custoFreteReal'] ?? 0,
                        $p['custoRota'] ?? 0,
                        $p['custoTotalLogistico'] ?? 0,
                        $p['pesoReal'] ?? 0,
                        $p['creditoMontagens'] ?? 0,
                        $p['debitoMontagens'] ?? 0,
                        $p['saldoPedidoLogistico'] ?? 0,
                        $p['vazamentoFrete'] ?? 0,
                        $p['statusEntrega'] ?? '',
                        (int)($p['isDivergente'] ?? 0),
                        $p['valorApoio'] ?? 0,
                        $p['margemDeduzidaCancelamento'] ?? 0,
                        $p['margemDeduzidaDevolucao'] ?? 0,
                        (int)($p['isDevolvido'] ?? 0),
                        (int)($p['alertaFreteDuplicado'] ?? 0),
                        $p['pesoKg'] ?? 0,
                        $p['mkt'] ?? 0,
                        $p['cac'] ?? 0,
                        $p['filial'] ?? '',
                        $p['statusOcorrencia'] ?? '',
                        $p['tipoOcorrencia'] ?? '',
                        $p['cmv'] ?? 0,
                        (int)($p['freteConsumido'] ?? 0),
                        $p['custoFreteAcumulado'] ?? 0,
                        $p['modalidadeManual'] ?? null,
                        $p['modalidadeAutodetect'] ?? null
                    ]);
                }
            }

            // Insert Ajustes
            if (!empty($input['ajustesExtras'])) {
                $sqlA = "INSERT INTO ajustes_extras (id, mes_referencia, descricao, valor, tipo, pedido_mu, data) VALUES (?, ?, ?, ?, ?, ?, ?)";
                $stmtA = $pdo->prepare($sqlA);
                foreach ($input['ajustesExtras'] as $a) {
                    $stmtA->execute([
                        $a['id'] ?? uniqid(),
                        $mesRef,
                        $a['descricao'] ?? '',
                        $a['valor'] ?? 0,
                        $a['tipo'] ?? '',
                        $a['pedidoMU'] ?? '',
                        $a['data'] ?? ''
                    ]);
                }
            }
            
            // Insert Historico Ajustes Margem
            if (!empty($input['historicoAjustes'])) {
                $sqlH = "INSERT INTO historico_ajustes_margem (id, pedido_id, valor, tipo_ajuste, data, usuario, descricao) VALUES (?, ?, ?, ?, ?, ?, ?)";
                $stmtH = $pdo->prepare($sqlH);
                foreach ($input['historicoAjustes'] as $h) {
                    $stmtH->execute([
                        $h['id'] ?? uniqid(),
                        $h['pedidoId'] ?? '',
                        $h['valor'] ?? 0,
                        $h['tipoAjuste'] ?? '',
                        $h['data'] ?? date('Y-m-d H:i:s'),
                        $h['usuario'] ?? '',
                        $h['descricao'] ?? ''
                    ]);
                }
            }

            // Insert Ocorrencias Devolucao
            if (!empty($input['ocorrencias'])) {
                $sqlO = "INSERT INTO ocorrencias_devolucao (id, pedido_original_id, pedido_substituto_id, diferenca_margem, status_validacao, mes_referencia_original, data_registro) VALUES (?, ?, ?, ?, ?, ?, ?)";
                $stmtO = $pdo->prepare($sqlO);
                foreach ($input['ocorrencias'] as $o) {
                    $stmtO->execute([
                        $o['id'] ?? uniqid(),
                        $o['pedidoOriginalId'] ?? '',
                        $o['pedidoSubstitutoId'] ?? '',
                        $o['diferencaMargem'] ?? 0,
                        $o['statusValidacao'] ?? 'PENDENTE',
                        $o['mesReferenciaOriginal'] ?? '',
                        $o['dataRegistro'] ?? date('Y-m-d H:i:s')
                    ]);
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
}
?>
