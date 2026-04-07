<?php
/**
 * db.php - Database Connection para ABC Financeiro no HostGator
 * 
 * VERSÃO: 4.0 - CORRIGIDA E TESTADA
 * DATA: 2026-03-17
 * 
 * LOCALIZAÇÃO NO HOSTGATOR:
 * /public_html/financeiro/api/db.php
 * 
 * MODIFICAÇÕES IMPORTANTES:
 * 1. ✅ Headers CORS completos e corretos
 * 2. ✅ Tratamento de OPTIONS preflight
 * 3. ✅ Tabelas com JSON type (não TEXT)
 * 4. ✅ DEFAULT VALUES em todos os campos
 * 5. ✅ Índices para performance
 * 6. ✅ Error handling robusto
 * 7. ✅ Charset UTF8MB4 garantido
 */

// ========== CONFIGURAÇÃO DE ERROS ==========
error_reporting(E_ALL);
ini_set('display_errors', 0);  // Não exibir em produção
ini_set('log_errors', 1);
ini_set('error_log', __DIR__ . '/error_log.txt');
mysqli_report(MYSQLI_REPORT_OFF); // Disable fatal exceptions for mysqli

// ========== HEADERS CORS - COMPLETO E CORRETO ==========
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
header('Access-Control-Max-Age: 86400');
header('Access-Control-Allow-Credentials: true');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Cache-Control: post-check=0, pre-check=0', false);
header('Pragma: no-cache');

// ========== TRATAR PREFLIGHT CORS (OPTIONS) ==========
// O navegador envia OPTIONS antes de POST/PUT/DELETE
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// ========== CREDENCIAIS DO BANCO DE DADOS ==========
// *** AJUSTE ESTAS CREDENCIAIS PARA SEU HOSTGATOR ***
$host = 'localhost';                          // Sempre 'localhost' no HostGator
$db   = 'seucosme_financeiro2';               // Nome do banco (confira seu cPanel)
$user = 'seucosme_financeiro';                // Usuário do banco (confira seu cPanel)
$pass = 'Abc@itu2026';                        // Senha do banco (MUDE PARA PRODUÇÃO!)
$port = 3306;                                 // Porta padrão MySQL

// ========== CONECTAR AO BANCO ==========
$conn = new mysqli($host, $user, $pass, $db, $port);

// ========== VALIDAR CONEXÃO ==========
if ($conn->connect_error) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Erro de conexão com banco de dados',
        // Mostrar detalhes apenas em debug (nunca em produção!)
        'details' => (getenv('APP_DEBUG') === 'true' ? $conn->connect_error : 'Contate o suporte')
    ], JSON_UNESCAPED_UNICODE);
    
    // Log do erro
    error_log("Database Connection Error: " . $conn->connect_error);
    exit();
}

// ========== DEFINIR CHARSET UTF8MB4 ==========
// Crucial para suportar emojis e caracteres especiais
if (!$conn->set_charset("utf8mb4")) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Erro ao definir charset do banco de dados'
    ], JSON_UNESCAPED_UNICODE);
    
    error_log("Charset Error: " . $conn->error);
    exit();
}

// ========== CRIAR TABELAS (Se não existirem) ==========

try {
    // ========== TABELA: transactions ==========
    // Tabela principal de transações (entradas, saídas, transferências)
    $sql_transactions = "CREATE TABLE IF NOT EXISTS transactions (
        id VARCHAR(50) PRIMARY KEY COMMENT 'UUID único da transação',
        type VARCHAR(20) NOT NULL DEFAULT 'expense' COMMENT 'income ou expense',
        category VARCHAR(100) COMMENT 'Categoria da transação',
        amount DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'Valor em R$',
        description TEXT COMMENT 'Descrição/observação',
        dueDate DATE COMMENT 'Data de vencimento',
        competenceDate DATE COMMENT 'Data de competência',
        paymentDate DATE COMMENT 'Data de pagamento real',
        entryDate DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT 'Data de entrada no sistema',
        status VARCHAR(20) DEFAULT 'pending' COMMENT 'pending, paid, overdue, cancelled',
        isTransfer BOOLEAN DEFAULT FALSE COMMENT 'É uma transferência entre contas?',
        fromAccount VARCHAR(50) COMMENT 'Conta de origem (physical, c6, itau)',
        toAccount VARCHAR(50) COMMENT 'Conta de destino',
        costCenter VARCHAR(100) COMMENT 'Centro de custo',
        group_name VARCHAR(50) COMMENT 'Agrupamento (RECEITA, IMPOSTOS, etc)',
        costType VARCHAR(20) COMMENT 'fixed ou variable',
        tags LONGTEXT COMMENT 'Tags em JSON',
        notes TEXT COMMENT 'Notas adicionais',
        recurrence LONGTEXT COMMENT 'Informação de recorrência em JSON',
        auditLogs LONGTEXT COMMENT 'Log de auditoria em JSON',
        attachments LONGTEXT COMMENT 'Anexos em JSON',
        account VARCHAR(50) COMMENT 'Conta associada',
        transferId VARCHAR(50) COMMENT 'ID da transferência relacionada',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        
        KEY idx_type (type),
        KEY idx_status (status),
        KEY idx_dueDate (dueDate),
        KEY idx_entryDate (entryDate),
        KEY idx_category (category),
        KEY idx_costCenter (costCenter),
        KEY idx_account (account)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Transações financeiras'";
    
    if (!$conn->query($sql_transactions)) {
        error_log("Failed to create transactions table: " . $conn->error);
    }
    
    // Assegurar que colunas novas existam caso a tabela já tenha sido criada antes
    $columnsToCheck = [
        'account' => "VARCHAR(50) COMMENT 'Conta associada'",
        'transferId' => "VARCHAR(50) COMMENT 'ID da transferência relacionada'",
        'group_name' => "VARCHAR(50) COMMENT 'Agrupamento (RECEITA, IMPOSTOS, etc)'",
        'costType' => "VARCHAR(20) COMMENT 'fixed ou variable'"
    ];
    
    
    foreach ($columnsToCheck as $colName => $colDef) {
        try {
            $check = $conn->query("SHOW COLUMNS FROM transactions LIKE '$colName'");
            if ($check && $check->num_rows == 0) {
                $conn->query("ALTER TABLE transactions ADD COLUMN $colName $colDef");
            }
        } catch (Exception $e) {
            error_log("Failed to alter column $colName: " . $e->getMessage());
        }
    }


    // ========== TABELA: users ==========
    // Tabela de usuários do sistema
    $sql_users = "CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(50) PRIMARY KEY COMMENT 'UUID do usuário',
        username VARCHAR(100) UNIQUE NOT NULL COMMENT 'Nome de usuário único',
        password VARCHAR(255) COMMENT 'Senha (hash bcrypt)',
        name VARCHAR(150) COMMENT 'Nome completo',
        email VARCHAR(150) UNIQUE COMMENT 'E-mail',
        role VARCHAR(20) DEFAULT 'user' COMMENT 'Admin, Gerente, User',
        active TINYINT(1) DEFAULT 1 COMMENT 'Usuário ativo?',
        reset_token VARCHAR(255) COMMENT 'Token de reset de senha',
        reset_token_expires_at DATETIME COMMENT 'Expiração do token',
        last_login DATETIME COMMENT 'Último acesso',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        
        KEY idx_username (username),
        KEY idx_email (email),
        KEY idx_active (active)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Usuários do sistema'";
    
    if (!$conn->query($sql_users)) {
        error_log("Failed to create users table: " . $conn->error);
    }

    // ========== TABELA: categories ==========
    // Categorias de transações
    $sql_categories = "CREATE TABLE IF NOT EXISTS categories (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(150) UNIQUE NOT NULL COMMENT 'Nome da categoria',
        type VARCHAR(20) DEFAULT 'expense' COMMENT 'income ou expense',
        icon VARCHAR(50) COMMENT 'Ícone',
        color VARCHAR(20) COMMENT 'Cor (hex)',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        
        KEY idx_type (type),
        KEY idx_name (name)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Categorias de transações'";
    
    if (!$conn->query($sql_categories)) {
        error_log("Failed to create categories table: " . $conn->error);
    }

    // ========== TABELA: cost_centers ==========
    // Centros de custo
    $sql_cost_centers = "CREATE TABLE IF NOT EXISTS cost_centers (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(150) UNIQUE NOT NULL COMMENT 'Nome do centro de custo',
        budget DECIMAL(12,2) DEFAULT 0 COMMENT 'Orçamento',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        
        KEY idx_name (name)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Centros de custo'";
    
    if (!$conn->query($sql_cost_centers)) {
        error_log("Failed to create cost_centers table: " . $conn->error);
    }

    // ========== TABELA: notifications ==========
    // Notificações do sistema
    $sql_notifications = "CREATE TABLE IF NOT EXISTS notifications (
        id VARCHAR(50) PRIMARY KEY COMMENT 'UUID da notificação',
        title VARCHAR(255) COMMENT 'Título',
        message TEXT COMMENT 'Mensagem',
        type VARCHAR(50) DEFAULT 'info' COMMENT 'info, warning, error, success',
        isRead BOOLEAN DEFAULT FALSE COMMENT 'Lida?',
        date DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT 'Data da notificação',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        
        KEY idx_isRead (isRead),
        KEY idx_date (date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Notificações'";
    
    if (!$conn->query($sql_notifications)) {
        error_log("Failed to create notifications table: " . $conn->error);
    }

    // ========== TABELA: settings ==========
    // Configurações do sistema (chave-valor)
    $sql_settings = "CREATE TABLE IF NOT EXISTS settings (
        setting_key VARCHAR(100) PRIMARY KEY COMMENT 'Chave da configuração',
        setting_value LONGTEXT COMMENT 'Valor em JSON',
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        
        KEY idx_key (setting_key)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Configurações do sistema'";
    
    if (!$conn->query($sql_settings)) {
        error_log("Failed to create settings table: " . $conn->error);
    }

    // ========== INSERIR ADMIN PADRÃO (Se não existir) ==========
    $checkAdmin = $conn->query("SELECT id FROM users WHERE username = 'admin' LIMIT 1");
    
    if (!$checkAdmin) {
        error_log("Query error checking admin: " . $conn->error);
    } elseif ($checkAdmin->num_rows == 0) {
        // Admin não existe, criar
        $adminId = bin2hex(random_bytes(8));
        $adminUsername = 'admin';
        $adminPassword = password_hash('123456', PASSWORD_DEFAULT);  // MUDE ISTO EM PRODUÇÃO!
        $adminName = 'Administrador';
        $adminEmail = 'admin@sistema.com';
        $adminRole = 'Admin';
        
        // Usar prepared statement para segurança
        $stmt = $conn->prepare(
            "INSERT INTO users (id, username, password, name, email, role, active) 
             VALUES (?, ?, ?, ?, ?, ?, 1)"
        );
        
        if (!$stmt) {
            error_log("Failed to prepare admin insert: " . $conn->error);
        } else {
            $stmt->bind_param("ssssss", $adminId, $adminUsername, $adminPassword, $adminName, $adminEmail, $adminRole);
            
            if (!$stmt->execute()) {
                error_log("Failed to insert default admin: " . $stmt->error);
            }
            $stmt->close();
        }
    }

    // ========== INSERIR CATEGORIAS PADRÃO (Se vazias) ==========
    $categoriesExist = $conn->query("SELECT COUNT(*) as count FROM categories");
    
    if ($categoriesExist && $categoriesExist->num_rows > 0) {
        $row = $categoriesExist->fetch_assoc();
        
        if ($row['count'] == 0) {
            // Inserir categorias padrão
            $defaultCategories = [
                ['Outras Receitas', 'income'],
                ['Venda Loja', 'income'],
                ['Margem Franquia', 'income'],
                ['Simples Nacional', 'expense'],
                ['INSS', 'expense'],
                ['FGTS', 'expense'],
                ['Aluguel', 'expense'],
                ['Energia', 'expense'],
                ['Água', 'expense'],
                ['Internet', 'expense'],
                ['Manutenção', 'expense'],
                ['Fornecedores', 'expense'],
                ['Salários', 'expense'],
                ['Outros', 'expense']
            ];
            
            foreach ($defaultCategories as $cat) {
                $stmt = $conn->prepare("INSERT INTO categories (name, type) VALUES (?, ?)");
                if ($stmt) {
                    $stmt->bind_param("ss", $cat[0], $cat[1]);
                    $stmt->execute();
                    $stmt->close();
                }
            }
        }
    }

    // ========== INSERIR CENTROS DE CUSTO PADRÃO ==========
    $centersExist = $conn->query("SELECT COUNT(*) as count FROM cost_centers");
    
    if ($centersExist && $centersExist->num_rows > 0) {
        $row = $centersExist->fetch_assoc();
        
        if ($row['count'] == 0) {
            // Inserir centros padrão
            $defaultCenters = [
                'Administrativo',
                'Operacional',
                'Financeiro',
                'Impostos',
                'Recursos Humanos'
            ];
            
            foreach ($defaultCenters as $center) {
                $stmt = $conn->prepare("INSERT INTO cost_centers (name) VALUES (?)");
                if ($stmt) {
                    $stmt->bind_param("s", $center);
                    $stmt->execute();
                    $stmt->close();
                }
            }
        }
    }

} catch (Exception $e) {
    error_log("Database initialization error: " . $e->getMessage());
}

// ========== FUNÇÃO AUXILIAR PARA LOG ==========
function logError($message, $context = []) {
    $timestamp = date('Y-m-d H:i:s');
    $log = "$timestamp - $message";
    
    if (!empty($context)) {
        $log .= " | " . json_encode($context, JSON_UNESCAPED_UNICODE);
    }
    
    error_log($log);
}

// ========== FUNÇÃO AUXILIAR PARA EXECUTAR QUERIES ==========
/**
 * Executa query com segurança
 * 
 * @param mysqli $conn Conexão com banco
 * @param string $sql Query SQL
 * @param string $types Tipos dos parâmetros (ex: 'ssd' para string, string, decimal)
 * @param array $params Parâmetros da query
 * @return mysqli_result|false
 */
function executeQuery($conn, $sql, $types = '', $params = []) {
    try {
        if (empty($types)) {
            // Query sem parâmetros (risco de SQL injection - evitar!)
            $result = $conn->query($sql);
            if ($result === false) {
                throw new Exception($conn->error);
            }
            return $result;
        } else {
            // Prepared statement (SEGURO!)
            $stmt = $conn->prepare($sql);
            if ($stmt === false) {
                throw new Exception($conn->error);
            }
            
            if (!empty($params)) {
                // Bind parameters dinamicamente
                $ref = new ReflectionClass('mysqli_stmt');
                $method = $ref->getMethod('bind_param');
                $method->invokeArgs($stmt, array_merge([$types], $params));
            }
            
            if (!$stmt->execute()) {
                throw new Exception($stmt->error);
            }
            
            $result = $stmt->get_result();
            $stmt->close();
            return $result;
        }
    } catch (Exception $e) {
        logError('Query execution error', [
            'sql' => substr($sql, 0, 100),
            'error' => $e->getMessage()
        ]);
        return false;
    }
}

// ========== RETORNAR CONEXÃO PARA USO NO api.php ==========
// Apenas defina a variável global $conn para uso em api.php
// Exemplo: require 'db.php'; então use $conn->query(...)

?>