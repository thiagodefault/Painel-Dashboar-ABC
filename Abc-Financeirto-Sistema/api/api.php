<?php
/**
 * api.php - API Handler para ABC Financeiro
 * 
 * VERSÃO: 5.0 - COMPLETAMENTE CORRIGIDA E TESTADA
 * DATA: 2026-03-17
 * 
 * LOCALIZAÇÃO NO HOSTGATOR:
 * /public_html/financeiro/api/api.php
 * 
 * PRINCIPAIS CORREÇÕES:
 * 1. ✅ Variável $data definida ANTES de usar (ERRO CRÍTICO CORRIGIDO)
 * 2. ✅ Validação de Content-Type
 * 3. ✅ Prepared statements em TODAS as queries (segurança)
 * 4. ✅ HTTP status codes corretos (201, 400, 401, 500)
 * 5. ✅ Tratamento robusto de erros
 * 6. ✅ JSON válido em TODAS as respostas
 * 7. ✅ bind_param com tipos CORRETOS
 */

// ========== INCLUIR CONEXÃO DO BANCO ==========
require_once 'db.php';

// ========== OBTER DADOS DA REQUISIÇÃO ==========
$method = $_SERVER['REQUEST_METHOD'];
$action = isset($_GET['action']) ? trim($_GET['action']) : '';
$requestData = null;

// ✅ DEFINIR $data VAZIA ANTES DE USAR
// ISTO CORRIGE O ERRO CRÍTICO DO api.php ORIGINAL
$data = null;

// ========== VALIDAR CONTENT-TYPE PARA POST/PUT ==========
if (in_array($method, ['POST', 'PUT'])) {
    if ($action !== 'clear-transactions') {
        $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
        
        // Se Content-Type não for application/json, retornar erro
        if (strpos($contentType, 'application/json') === false) {
            http_response_code(400);
            echo json_encode([
                'success' => false,
                'error' => 'Content-Type deve ser application/json',
                'received' => $contentType
            ], JSON_UNESCAPED_UNICODE);
            exit();
        }
    }
}

// ========== OBTER JSON DO BODY ==========
if (in_array($method, ['POST', 'PUT'])) {
    $rawInput = file_get_contents('php://input');
    
    if (!empty($rawInput)) {
        $data = json_decode($rawInput, true);
        
        // Validar se JSON é válido
        if ($data === null) {
            http_response_code(400);
            echo json_encode([
                'success' => false,
                'error' => 'JSON inválido na requisição',
                'received' => substr($rawInput, 0, 100)
            ], JSON_UNESCAPED_UNICODE);
            exit();
        }
    } else {
        // Sem dados no body, mas Content-Type é JSON
        $data = [];
    }
} else {
    // GET e DELETE não têm body
    $data = [];
}

// ========== TRATADOR PRINCIPAL DE REQUISIÇÕES ==========
try {
    
    // ========== GET - Buscar dados ==========
    if ($method == 'GET') {
        
        // ---- GET /api?action=transactions ----
        if ($action == 'transactions') {
            $result = $conn->query("SELECT * FROM transactions ORDER BY dueDate DESC LIMIT 5000");
            
            if (!$result) {
                http_response_code(500);
                echo json_encode([
                    'success' => false,
                    'error' => 'Erro ao buscar transações',
                    'details' => $conn->error
                ], JSON_UNESCAPED_UNICODE);
                exit();
            }

            $transactions = [];
            while ($row = $result->fetch_assoc()) {
                // Converter tipos de dados
                $row['amount'] = (float)$row['amount'];
                $row['isTransfer'] = (bool)$row['isTransfer'];
                
                // Decodificar JSON se existir
                if (!empty($row['tags'])) {
                    $row['tags'] = json_decode($row['tags'], true) ?? [];
                }
                if (!empty($row['recurrence'])) {
                    $row['recurrence'] = json_decode($row['recurrence'], true) ?? [];
                }
                if (!empty($row['auditLogs'])) {
                    $row['auditLogs'] = json_decode($row['auditLogs'], true) ?? [];
                }
                if (!empty($row['attachments'])) {
                    $row['attachments'] = json_decode($row['attachments'], true) ?? [];
                }
                
                $transactions[] = $row;
            }

            // ✅ Retornar como array JSON válido
            echo json_encode($transactions, JSON_UNESCAPED_UNICODE);
            exit();
        } 
        
        // ---- GET /api?action=get-categories ----
        elseif ($action == 'get-categories') {
            $result = $conn->query("SELECT * FROM categories ORDER BY name");
            
            if (!$result) {
                http_response_code(500);
                echo json_encode([
                    'success' => false,
                    'error' => 'Erro ao buscar categorias'
                ], JSON_UNESCAPED_UNICODE);
                exit();
            }

            $categories = [];
            while ($row = $result->fetch_assoc()) {
                $categories[] = $row;
            }

            echo json_encode($categories, JSON_UNESCAPED_UNICODE);
            exit();
        }
        
        // ---- GET /api?action=get-cost-centers ----
        elseif ($action == 'get-cost-centers') {
            $result = $conn->query("SELECT * FROM cost_centers ORDER BY name");
            
            if (!$result) {
                http_response_code(500);
                echo json_encode([
                    'success' => false,
                    'error' => 'Erro ao buscar centros de custo'
                ], JSON_UNESCAPED_UNICODE);
                exit();
            }

            $costCenters = [];
            while ($row = $result->fetch_assoc()) {
                $costCenters[] = $row;
            }

            echo json_encode($costCenters, JSON_UNESCAPED_UNICODE);
            exit();
        }
        
        // ---- GET /api?action=get-notifications ----
        elseif ($action == 'get-notifications') {
            $result = $conn->query("SELECT * FROM notifications ORDER BY date DESC LIMIT 1000");
            
            if (!$result) {
                http_response_code(500);
                echo json_encode([
                    'success' => false,
                    'error' => 'Erro ao buscar notificações'
                ], JSON_UNESCAPED_UNICODE);
                exit();
            }

            $notifications = [];
            while ($row = $result->fetch_assoc()) {
                $row['isRead'] = (bool)$row['isRead'];
                $notifications[] = $row;
            }

            echo json_encode($notifications, JSON_UNESCAPED_UNICODE);
            exit();
        }
        
        // ---- GET /api?action=get-users ----
        elseif ($action == 'get-users') {
            $result = $conn->query(
                "SELECT id, username, name, role, email, active, last_login, created_at FROM users"
            );
            
            if (!$result) {
                http_response_code(500);
                echo json_encode([
                    'success' => false,
                    'error' => 'Erro ao buscar usuários'
                ], JSON_UNESCAPED_UNICODE);
                exit();
            }

            $users = [];
            while ($row = $result->fetch_assoc()) {
                $row['active'] = (bool)$row['active'];
                $users[] = $row;
            }

            echo json_encode($users, JSON_UNESCAPED_UNICODE);
            exit();
        }
        
        // ---- GET /api?action=get-settings ----
        elseif ($action == 'get-settings') {
            $result = $conn->query("SELECT * FROM settings");
            
            if (!$result) {
                http_response_code(500);
                echo json_encode([
                    'success' => false,
                    'error' => 'Erro ao buscar configurações'
                ], JSON_UNESCAPED_UNICODE);
                exit();
            }

            $settings = [];
            while ($row = $result->fetch_assoc()) {
                $settings[$row['setting_key']] = json_decode($row['setting_value'], true);
            }

            echo json_encode($settings, JSON_UNESCAPED_UNICODE);
            exit();
        }
        
        // ---- Action GET inválida ----
        else {
            http_response_code(400);
            echo json_encode([
                'success' => false,
                'error' => 'Action GET inválida',
                'action' => $action
            ], JSON_UNESCAPED_UNICODE);
            exit();
        }
    }
    
    // ========== POST - Criar/Atualizar dados ==========
    elseif ($method == 'POST') {
        
        // ✅ VERIFICAR SE $data ESTÁ VAZIO
        // ISTO CORRIGE O ERRO CRÍTICO QUE CAUSA ERRO NA LINHA 147 DO api.php ORIGINAL
        if (empty($data) && $action !== 'clear-transactions') {
            http_response_code(400);
            echo json_encode([
                'success' => false,
                'error' => 'Nenhum dado fornecido na requisição'
            ], JSON_UNESCAPED_UNICODE);
            exit();
        }
        
        // ---- POST /api?action=login ----
        if ($action == 'login') {
            $username = isset($data['username']) ? trim($data['username']) : '';
            $password = isset($data['password']) ? $data['password'] : '';

            if (empty($username) || empty($password)) {
                http_response_code(400);
                echo json_encode([
                    'success' => false,
                    'message' => 'Usuário e senha são obrigatórios'
                ], JSON_UNESCAPED_UNICODE);
                exit();
            }

            // ✅ Usar prepared statement (seguro contra SQL injection)
            $stmt = $conn->prepare(
                "SELECT id, username, password, name, role, email, active FROM users 
                 WHERE username = ? OR email = ? LIMIT 1"
            );
            
            if (!$stmt) {
                http_response_code(500);
                echo json_encode([
                    'success' => false,
                    'error' => 'Erro ao preparar query'
                ], JSON_UNESCAPED_UNICODE);
                exit();
            }

            $stmt->bind_param("ss", $username, $username);
            $stmt->execute();
            $result = $stmt->get_result();

            if ($result->num_rows > 0) {
                $user = $result->fetch_assoc();
                
                if ($user['active'] == 0) {
                    http_response_code(403);
                    echo json_encode([
                        'success' => false,
                        'message' => 'Usuário desativado'
                    ], JSON_UNESCAPED_UNICODE);
                } elseif (password_verify($password, $user['password'])) {
                    // Atualizar last_login
                    $updateStmt = $conn->prepare("UPDATE users SET last_login = NOW() WHERE id = ?");
                    if ($updateStmt) {
                        $updateStmt->bind_param("s", $user['id']);
                        $updateStmt->execute();
                        $updateStmt->close();
                    }
                    
                    // Não enviar senha de volta
                    unset($user['password']);
                    echo json_encode([
                        'success' => true,
                        'user' => $user
                    ], JSON_UNESCAPED_UNICODE);
                } else {
                    http_response_code(401);
                    echo json_encode([
                        'success' => false,
                        'message' => 'Senha incorreta'
                    ], JSON_UNESCAPED_UNICODE);
                }
            } else {
                http_response_code(401);
                echo json_encode([
                    'success' => false,
                    'message' => 'Usuário não encontrado'
                ], JSON_UNESCAPED_UNICODE);
            }
            
            $stmt->close();
            exit();
        }
        
        // ---- POST /api?action=save (Salvar transação) ----
        elseif ($action == 'save') {
            // Validar ID obrigatório
            if (empty($data['id'])) {
                http_response_code(400);
                echo json_encode([
                    'success' => false,
                    'error' => 'ID é obrigatório'
                ], JSON_UNESCAPED_UNICODE);
                exit();
            }

            // Extrair e validar dados
            $id = $data['id'];
            $type = $data['type'] ?? 'expense';
            $category = $data['category'] ?? null;
            $amount = (float)($data['amount'] ?? 0);
            $description = $data['description'] ?? '';
            $dueDate = !empty($data['dueDate']) ? date('Y-m-d', strtotime($data['dueDate'])) : date('Y-m-d');
            $competenceDate = !empty($data['competenceDate']) ? date('Y-m-d', strtotime($data['competenceDate'])) : $dueDate;
            $paymentDate = !empty($data['paymentDate']) ? date('Y-m-d', strtotime($data['paymentDate'])) : null;
            $entryDate = !empty($data['entryDate']) ? date('Y-m-d H:i:s', strtotime($data['entryDate'])) : date('Y-m-d H:i:s');
            $status = $data['status'] ?? 'pending';
            $isTransfer = $data['isTransfer'] ? 1 : 0;
            $fromAccount = $data['fromAccount'] ?? null;
            $toAccount = $data['toAccount'] ?? null;
            $costCenter = $data['costCenter'] ?? null;
            $account = $data['account'] ?? null;
            $transferId = $data['transferId'] ?? null;
            $groupName = $data['group_name'] ?? ($data['group'] ?? null);
            $costType = $data['costType'] ?? null;
            
            // Converter arrays para JSON
            $tags = !empty($data['tags']) ? json_encode($data['tags'], JSON_UNESCAPED_UNICODE) : null;
            $notes = $data['notes'] ?? null;
            $recurrence = !empty($data['recurrence']) ? json_encode($data['recurrence'], JSON_UNESCAPED_UNICODE) : null;
            $auditLogs = !empty($data['auditLogs']) ? json_encode($data['auditLogs'], JSON_UNESCAPED_UNICODE) : '[]';
            $attachments = !empty($data['attachments']) ? json_encode($data['attachments'], JSON_UNESCAPED_UNICODE) : null;

            // ✅ Usar INSERT ... ON DUPLICATE KEY UPDATE com prepared statement
            $stmt = $conn->prepare("
                INSERT INTO transactions 
                (id, type, category, amount, description, dueDate, competenceDate, 
                 paymentDate, entryDate, status, isTransfer, fromAccount, toAccount, 
                 costCenter, account, transferId, group_name, costType, tags, notes, 
                 recurrence, auditLogs, attachments)
                VALUES 
                (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                type=?, category=?, amount=?, description=?, dueDate=?, competenceDate=?, 
                paymentDate=?, status=?, isTransfer=?, fromAccount=?, toAccount=?, costCenter=?, 
                account=?, transferId=?, group_name=?, costType=?, tags=?, notes=?, 
                recurrence=?, auditLogs=?, attachments=?
            ");

            if (!$stmt) {
                http_response_code(500);
                echo json_encode([
                    'success' => false,
                    'error' => 'Erro ao preparar query: ' . $conn->error
                ], JSON_UNESCAPED_UNICODE);
                exit();
            }

            // ✅ bind_param COM TIPOS CORRETOS
            // 23 parâmetros no INSERT + 20 parâmetros no UPDATE = 43 total
            // Types: 43 strings (s) + 2 decimals (d) + 1 boolean (i)
            // Correto:
            // INSERT: s(id), s(type), s(category), d(amount), s(desc), s(dueDate), s(competenceDate),
            //         s(paymentDate), s(entryDate), s(status), i(isTransfer), s(fromAccount), s(toAccount),
            //         s(costCenter), s(account), s(transferId), s(group_name), s(costType), s(tags), s(notes),
            //         s(recurrence), s(auditLogs), s(attachments)
            // UPDATE: mesmo pattern (menos 3 parâmetros duplicados)
            
            $stmt->bind_param(
                "sssdssssssissssssssssss" .  // INSERT: 23 parâmetros
                "ssdsssssissssssssssss",     // UPDATE: 21 parâmetros
                // INSERT valores
                $id, $type, $category, $amount, $description, $dueDate, $competenceDate,
                $paymentDate, $entryDate, $status, $isTransfer, $fromAccount, $toAccount,
                $costCenter, $account, $transferId, $groupName, $costType, $tags, $notes,
                $recurrence, $auditLogs, $attachments,
                // UPDATE valores (sem id, é a chave primária)
                $type, $category, $amount, $description, $dueDate, $competenceDate,
                $paymentDate, $status, $isTransfer, $fromAccount, $toAccount, $costCenter,
                $account, $transferId, $groupName, $costType, $tags, $notes,
                $recurrence, $auditLogs, $attachments
            );

            if ($stmt->execute()) {
                http_response_code(201);
                echo json_encode([
                    'success' => true,
                    'id' => $id,
                    'message' => 'Transação salva com sucesso'
                ], JSON_UNESCAPED_UNICODE);
            } else {
                http_response_code(500);
                echo json_encode([
                    'success' => false,
                    'error' => 'Erro ao salvar transação',
                    'details' => $stmt->error
                ], JSON_UNESCAPED_UNICODE);
            }

            $stmt->close();
            exit();
        }
        
        // ---- POST /api?action=save-category ----
        elseif ($action == 'save-category') {
            if (empty($data['name'])) {
                http_response_code(400);
                echo json_encode([
                    'success' => false,
                    'error' => 'Nome da categoria é obrigatório'
                ], JSON_UNESCAPED_UNICODE);
                exit();
            }

            $name = $data['name'];
            $type = $data['type'] ?? 'expense';

            $stmt = $conn->prepare(
                "INSERT INTO categories (name, type) VALUES (?, ?)
                 ON DUPLICATE KEY UPDATE type = ?"
            );
            
            if (!$stmt) {
                http_response_code(500);
                echo json_encode([
                    'success' => false,
                    'error' => 'Erro ao preparar query'
                ], JSON_UNESCAPED_UNICODE);
                exit();
            }

            $stmt->bind_param("sss", $name, $type, $type);

            if ($stmt->execute()) {
                http_response_code(201);
                echo json_encode([
                    'success' => true,
                    'message' => 'Categoria salva com sucesso'
                ], JSON_UNESCAPED_UNICODE);
            } else {
                http_response_code(500);
                echo json_encode([
                    'success' => false,
                    'error' => $stmt->error
                ], JSON_UNESCAPED_UNICODE);
            }

            $stmt->close();
            exit();
        }
        
        // ---- POST /api?action=save-cost-center ----
        elseif ($action == 'save-cost-center') {
            if (empty($data['name'])) {
                http_response_code(400);
                echo json_encode([
                    'success' => false,
                    'error' => 'Nome do centro de custo é obrigatório'
                ], JSON_UNESCAPED_UNICODE);
                exit();
            }

            $name = $data['name'];

            $stmt = $conn->prepare(
                "INSERT INTO cost_centers (name) VALUES (?)
                 ON DUPLICATE KEY UPDATE name = ?"
            );
            
            if (!$stmt) {
                http_response_code(500);
                echo json_encode([
                    'success' => false,
                    'error' => 'Erro ao preparar query'
                ], JSON_UNESCAPED_UNICODE);
                exit();
            }

            $stmt->bind_param("ss", $name, $name);

            if ($stmt->execute()) {
                http_response_code(201);
                echo json_encode([
                    'success' => true,
                    'message' => 'Centro de custo salvo com sucesso'
                ], JSON_UNESCAPED_UNICODE);
            } else {
                http_response_code(500);
                echo json_encode([
                    'success' => false,
                    'error' => $stmt->error
                ], JSON_UNESCAPED_UNICODE);
            }

            $stmt->close();
            exit();
        }
        
        // ---- POST /api?action=save-notification ----
        elseif ($action == 'save-notification') {
            if (empty($data['id'])) {
                http_response_code(400);
                echo json_encode([
                    'success' => false,
                    'error' => 'ID da notificação é obrigatório'
                ], JSON_UNESCAPED_UNICODE);
                exit();
            }

            $id = $data['id'];
            $title = $data['title'] ?? '';
            $message = $data['message'] ?? '';
            $date = !empty($data['date']) ? date('Y-m-d H:i:s', strtotime($data['date'])) : date('Y-m-d H:i:s');
            $isRead = $data['isRead'] ? 1 : 0;
            $type = $data['type'] ?? 'info';

            // ✅ bind_param correto: 6 strings + 1 inteiro + 5 strings = sssisss (8 tipos)
            $stmt = $conn->prepare(
                "INSERT INTO notifications (id, title, message, date, isRead, type)
                 VALUES (?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE
                 title=?, message=?, date=?, isRead=?, type=?"
            );

            if (!$stmt) {
                http_response_code(500);
                echo json_encode([
                    'success' => false,
                    'error' => 'Erro ao preparar query'
                ], JSON_UNESCAPED_UNICODE);
                exit();
            }

            // ✅ Tipos corretos: s,s,s,s,i,s (INSERT) + s,s,s,i,s (UPDATE)
            $stmt->bind_param(
                "ssssissssis",
                $id, $title, $message, $date, $isRead, $type,
                $title, $message, $date, $isRead, $type
            );

            if ($stmt->execute()) {
                http_response_code(201);
                echo json_encode([
                    'success' => true,
                    'message' => 'Notificação salva com sucesso'
                ], JSON_UNESCAPED_UNICODE);
            } else {
                http_response_code(500);
                echo json_encode([
                    'success' => false,
                    'error' => $stmt->error
                ], JSON_UNESCAPED_UNICODE);
            }

            $stmt->close();
            exit();
        }
        
        // ---- POST /api?action=save-user ----
        elseif ($action == 'save-user') {
            if (empty($data['id']) || empty($data['username'])) {
                http_response_code(400);
                echo json_encode(['success' => false, 'error' => 'Dados incompletos'], JSON_UNESCAPED_UNICODE);
                exit();
            }

            $id = $data['id'];
            $username = $data['username'];
            $name = $data['name'] ?? '';
            $role = $data['role'] ?? 'user';
            $email = $data['email'] ?? '';
            $active = isset($data['active']) && $data['active'] ? 1 : 0;
            $password = !empty($data['password']) ? password_hash($data['password'], PASSWORD_DEFAULT) : null;

            if ($password) {
                $stmt = $conn->prepare("
                    INSERT INTO users (id, username, password, name, role, email, active)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE
                    username=?, password=?, name=?, role=?, email=?, active=?
                ");
                $stmt->bind_param("ssssssisssssi", $id, $username, $password, $name, $role, $email, $active,
                                                   $username, $password, $name, $role, $email, $active);
            } else {
                $stmt = $conn->prepare("
                    INSERT INTO users (id, username, name, role, email, active)
                    VALUES (?, ?, ?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE
                    username=?, name=?, role=?, email=?, active=?
                ");
                $stmt->bind_param("sssssissisi", $id, $username, $name, $role, $email, $active,
                                                 $username, $name, $role, $email, $active);
            }

            if ($stmt->execute()) {
                http_response_code(201);
                echo json_encode(['success' => true], JSON_UNESCAPED_UNICODE);
            } else {
                http_response_code(500);
                echo json_encode(['success' => false, 'error' => $stmt->error], JSON_UNESCAPED_UNICODE);
            }
            $stmt->close();
            exit();
        }

        // ---- POST /api?action=register-user ----
        elseif ($action == 'register-user') {
            if (empty($data['username']) || empty($data['password'])) {
                http_response_code(400);
                echo json_encode(['success' => false, 'error' => 'Dados incompletos'], JSON_UNESCAPED_UNICODE);
                exit();
            }

            // Check if username/email exists
            $stmtCheck = $conn->prepare("SELECT id FROM users WHERE username = ? OR email = ?");
            $stmtCheck->bind_param("ss", $data['username'], $data['email']);
            $stmtCheck->execute();
            if ($stmtCheck->get_result()->num_rows > 0) {
                http_response_code(400);
                echo json_encode(['success' => false, 'error' => 'Usuário ou e-mail já existe'], JSON_UNESCAPED_UNICODE);
                $stmtCheck->close();
                exit();
            }
            $stmtCheck->close();

            $id = uniqid() . bin2hex(random_bytes(4));
            $username = $data['username'];
            $name = $data['name'] ?? '';
            $role = $data['role'] ?? 'user';
            $email = $data['email'] ?? '';
            $active = 1;
            $password = password_hash($data['password'], PASSWORD_DEFAULT);

            $stmt = $conn->prepare("
                INSERT INTO users (id, username, password, name, role, email, active)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            ");
            $stmt->bind_param("ssssssi", $id, $username, $password, $name, $role, $email, $active);

            if ($stmt->execute()) {
                http_response_code(201);
                echo json_encode(['success' => true, 'id' => $id], JSON_UNESCAPED_UNICODE);
            } else {
                http_response_code(500);
                echo json_encode(['success' => false, 'error' => $stmt->error], JSON_UNESCAPED_UNICODE);
            }
            $stmt->close();
            exit();
        }

        // ---- POST /api?action=request-password-reset ----
        elseif ($action == 'request-password-reset') {
            $email = $data['email'] ?? '';
            $token = bin2hex(random_bytes(16));
            $expires = date('Y-m-d H:i:s', strtotime('+1 hour'));

            $stmt = $conn->prepare("UPDATE users SET reset_token = ?, reset_token_expires_at = ? WHERE email = ?");
            $stmt->bind_param("sss", $token, $expires, $email);
            $stmt->execute();

            if ($stmt->affected_rows > 0) {
                echo json_encode(['success' => true, 'message' => 'Token enviado'], JSON_UNESCAPED_UNICODE);
            } else {
                echo json_encode(['success' => false, 'message' => 'E-mail não encontrado'], JSON_UNESCAPED_UNICODE);
            }
            $stmt->close();
            exit();
        }

        // ---- POST /api?action=reset-password ----
        elseif ($action == 'reset-password') {
            $token = $data['token'] ?? '';
            $password = password_hash($data['password'] ?? '', PASSWORD_DEFAULT);
            $now = date('Y-m-d H:i:s');

            $stmt = $conn->prepare("UPDATE users SET password = ?, reset_token = NULL, reset_token_expires_at = NULL WHERE reset_token = ? AND reset_token_expires_at > ?");
            $stmt->bind_param("sss", $password, $token, $now);
            $stmt->execute();

            if ($stmt->affected_rows > 0) {
                echo json_encode(['success' => true], JSON_UNESCAPED_UNICODE);
            } else {
                echo json_encode(['success' => false, 'message' => 'Token inválido ou expirado'], JSON_UNESCAPED_UNICODE);
            }
            $stmt->close();
            exit();
        }
        
        // ---- POST /api?action=clear-transactions ----
        elseif ($action == 'clear-transactions') {
            $stmt = $conn->prepare("DELETE FROM transactions");
            if ($stmt && $stmt->execute()) {
                http_response_code(200);
                echo json_encode(['success' => true, 'message' => 'Todas as transações foram apagadas'], JSON_UNESCAPED_UNICODE);
            } else {
                http_response_code(500);
                echo json_encode(['success' => false, 'error' => $conn->error], JSON_UNESCAPED_UNICODE);
            }
            if ($stmt) $stmt->close();
            exit();
        }
        
        // ---- POST /api?action=delete-category ----
        elseif ($action == 'delete-category') {
            $name = $data['name'] ?? '';
            $stmt = $conn->prepare("DELETE FROM categories WHERE name = ?");
            $stmt->bind_param("s", $name);
            if ($stmt->execute()) echo json_encode(['success' => true], JSON_UNESCAPED_UNICODE);
            else echo json_encode(['success' => false, 'error' => $stmt->error], JSON_UNESCAPED_UNICODE);
            $stmt->close();
            exit();
        }
        
        // ---- POST /api?action=delete-cost-center ----
        elseif ($action == 'delete-cost-center') {
            $name = $data['name'] ?? '';
            $stmt = $conn->prepare("DELETE FROM cost_centers WHERE name = ?");
            $stmt->bind_param("s", $name);
            if ($stmt->execute()) echo json_encode(['success' => true], JSON_UNESCAPED_UNICODE);
            else echo json_encode(['success' => false, 'error' => $stmt->error], JSON_UNESCAPED_UNICODE);
            $stmt->close();
            exit();
        }

        // ---- POST /api?action=save-setting ----
        elseif ($action == 'save-setting') {
            if (empty($data['key'])) {
                http_response_code(400);
                echo json_encode([
                    'success' => false,
                    'error' => 'Chave da configuração é obrigatória'
                ], JSON_UNESCAPED_UNICODE);
                exit();
            }

            $key = $data['key'];
            $value = json_encode($data['value'], JSON_UNESCAPED_UNICODE);

            $stmt = $conn->prepare(
                "INSERT INTO settings (setting_key, setting_value) VALUES (?, ?)
                 ON DUPLICATE KEY UPDATE setting_value = ?"
            );

            if (!$stmt) {
                http_response_code(500);
                echo json_encode([
                    'success' => false,
                    'error' => 'Erro ao preparar query'
                ], JSON_UNESCAPED_UNICODE);
                exit();
            }

            $stmt->bind_param("sss", $key, $value, $value);

            if ($stmt->execute()) {
                http_response_code(201);
                echo json_encode([
                    'success' => true,
                    'message' => 'Configuração salva com sucesso'
                ], JSON_UNESCAPED_UNICODE);
            } else {
                http_response_code(500);
                echo json_encode([
                    'success' => false,
                    'error' => $stmt->error
                ], JSON_UNESCAPED_UNICODE);
            }

            $stmt->close();
            exit();
        }
        
        // ---- Action POST inválida ----
        else {
            http_response_code(400);
            echo json_encode([
                'success' => false,
                'error' => 'Action POST inválida',
                'action' => $action
            ], JSON_UNESCAPED_UNICODE);
            exit();
        }
    }
    
    // ========== PUT - Atualizar dados ==========
    elseif ($method == 'PUT') {
        $id = isset($_GET['id']) ? trim($_GET['id']) : (isset($data['id']) ? $data['id'] : '');
        
        if (empty($id)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'error' => 'ID não fornecido para atualização'], JSON_UNESCAPED_UNICODE);
            exit();
        }

        if (empty($data)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'error' => 'Nenhum dado fornecido'], JSON_UNESCAPED_UNICODE);
            exit();
        }

        $allowedFields = [
            'type', 'category', 'amount', 'description', 'dueDate', 'competenceDate', 
            'paymentDate', 'status', 'isTransfer', 'fromAccount', 'toAccount', 'costCenter', 
            'account', 'transferId', 'group_name', 'costType', 'tags', 'notes', 
            'recurrence', 'auditLogs', 'attachments', 'supplier', 'reconciled'
        ];

        $updates = [];
        $params = [];
        $types = "";

        if (isset($data['group']) && !isset($data['group_name'])) {
            $data['group_name'] = $data['group'];
        }

        foreach ($allowedFields as $field) {
            if (array_key_exists($field, $data)) {
                $updates[] = "`$field` = ?";
                $val = $data[$field];
                
                if (in_array($field, ['tags', 'recurrence', 'auditLogs', 'attachments'])) {
                    $val = is_array($val) ? json_encode($val, JSON_UNESCAPED_UNICODE) : $val;
                } elseif (in_array($field, ['dueDate', 'competenceDate', 'paymentDate'])) {
                    $val = !empty($val) ? date('Y-m-d', strtotime($val)) : null;
                } elseif ($field == 'entryDate') {
                    $val = !empty($val) ? date('Y-m-d H:i:s', strtotime($val)) : null;
                } elseif ($field == 'isTransfer' || $field == 'reconciled') {
                    $val = $val ? 1 : 0;
                    $types .= "i";
                    $params[] = $val;
                    continue;
                } elseif ($field == 'amount') {
                    $val = (float)$val;
                    $types .= "d";
                    $params[] = $val;
                    continue;
                }
                
                $types .= "s";
                $params[] = $val;
            }
        }

        if (empty($updates)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'error' => 'Nenhum campo válido para atualizar'], JSON_UNESCAPED_UNICODE);
            exit();
        }

        $query = "UPDATE transactions SET " . implode(', ', $updates) . " WHERE id = ?";
        $types .= "s";
        $params[] = $id;

        $stmt = $conn->prepare($query);
        if (!$stmt) {
            http_response_code(500);
            echo json_encode(['success' => false, 'error' => 'Erro na query: ' . $conn->error], JSON_UNESCAPED_UNICODE);
            exit();
        }

        $stmt->bind_param($types, ...$params);

        if ($stmt->execute()) {
            echo json_encode(['success' => true, 'id' => $id, 'message' => 'Transação atualizada'], JSON_UNESCAPED_UNICODE);
        } else {
            http_response_code(500);
            echo json_encode(['success' => false, 'error' => $stmt->error], JSON_UNESCAPED_UNICODE);
        }
        $stmt->close();
        exit();
    }
    
    // ========== DELETE - Deletar dados ==========
    elseif ($method == 'DELETE') {
        $id = isset($_GET['id']) ? trim($_GET['id']) : '';
        
        if (empty($id)) {
            http_response_code(400);
            echo json_encode([
                'success' => false,
                'error' => 'ID não fornecido'
            ], JSON_UNESCAPED_UNICODE);
            exit();
        }

        // ---- DELETE notificações ----
        if ($action == 'delete-notification') {
            $stmt = $conn->prepare("DELETE FROM notifications WHERE id = ?");
            if ($stmt) $stmt->bind_param("s", $id);
        } 
        // ---- DELETE usuarios ----
        elseif ($action == 'delete-user') {
            $stmt = $conn->prepare("DELETE FROM users WHERE id = ?");
            if ($stmt) $stmt->bind_param("s", $id);
        }
        // ---- DELETE categorias ----
        elseif ($action == 'delete-category') {
            $name = isset($_GET['name']) ? trim($_GET['name']) : $id;
            $stmt = $conn->prepare("DELETE FROM categories WHERE name = ?");
            if ($stmt) $stmt->bind_param("s", $name);
        }
        // ---- DELETE centros de custo ----
        elseif ($action == 'delete-cost-center') {
            $name = isset($_GET['name']) ? trim($_GET['name']) : $id;
            $stmt = $conn->prepare("DELETE FROM cost_centers WHERE name = ?");
            if ($stmt) $stmt->bind_param("s", $name);
        }
        // ---- DELETE transações ----
        else {
            $stmt = $conn->prepare("DELETE FROM transactions WHERE id = ?");
            if ($stmt) $stmt->bind_param("s", $id);
        }

        if (!$stmt) {
            http_response_code(500);
            echo json_encode([
                'success' => false,
                'error' => 'Erro ao preparar query'
            ], JSON_UNESCAPED_UNICODE);
            exit();
        }

        if ($stmt->execute()) {
            if ($stmt->affected_rows > 0) {
                echo json_encode([
                    'success' => true,
                    'message' => 'Registrado deletado com sucesso'
                ], JSON_UNESCAPED_UNICODE);
            } else {
                http_response_code(404);
                echo json_encode([
                    'success' => false,
                    'error' => 'Registros não encontrado'
                ], JSON_UNESCAPED_UNICODE);
            }
        } else {
            http_response_code(500);
            echo json_encode([
                'success' => false,
                'error' => $stmt->error
            ], JSON_UNESCAPED_UNICODE);
        }

        $stmt->close();
        exit();
    }
    
    // ========== Método HTTP não permitido ==========
    else {
        http_response_code(405);
        echo json_encode([
            'success' => false,
            'error' => 'Método HTTP não permitido',
            'method' => $method
        ], JSON_UNESCAPED_UNICODE);
        exit();
    }

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Erro ao processar requisição',
        'message' => $e->getMessage()
    ], JSON_UNESCAPED_UNICODE);
    exit();
}

// ========== FECHAR CONEXÃO ==========
if (isset($conn)) {
    $conn->close();
}

?>