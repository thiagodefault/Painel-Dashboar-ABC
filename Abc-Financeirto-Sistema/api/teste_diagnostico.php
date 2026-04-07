<?php
/**
 * teste_diagnostico.php
 * 
 * Use este arquivo para diagnosticar problemas de conexão
 * Coloque em: /public_html/financeiro/api/teste_diagnostico.php
 * Acesse: https://seu-site.com.br/financeiro/api/teste_diagnostico.php
 */

// Não incluir db.php ainda, vamos testar manualmente

echo "<h1>🔍 DIAGNÓSTICO DE CONEXÃO</h1>";
echo "<hr>";

// ============================================
// TESTE 1: Verificar credenciais
// ============================================
echo "<h2>TESTE 1: Credenciais</h2>";

$host = getenv('DB_HOST') ?: 'localhost';
$db   = getenv('DB_NAME') ?: 'seucosme_financeiro2';
$user = getenv('DB_USER') ?: 'seucosme_financeiro';
$pass = getenv('DB_PASS') ?: 'Abc@itu2026';
$port = getenv('DB_PORT') ?: 3306;

echo "<pre>";
echo "Host: " . htmlspecialchars($host) . "\n";
echo "Database: " . htmlspecialchars($db) . "\n";
echo "User: " . htmlspecialchars($user) . "\n";
echo "Password: " . str_repeat("*", strlen($pass)) . "\n";
echo "Port: " . htmlspecialchars($port) . "\n";
echo "</pre>";

// ============================================
// TESTE 2: Tentar conectar
// ============================================
echo "<h2>TESTE 2: Conexão MySQL</h2>";

try {
    $conn = new mysqli($host, $user, $pass, $db, $port);
    
    if ($conn->connect_error) {
        echo "<p style='color: red; font-weight: bold;'>❌ ERRO DE CONEXÃO:</p>";
        echo "<pre style='color: red;'>" . htmlspecialchars($conn->connect_error) . "</pre>";
        die();
    }
    
    echo "<p style='color: green; font-weight: bold;'>✅ CONECTADO COM SUCESSO!</p>";
    echo "Servidor MySQL: " . htmlspecialchars($conn->server_info) . "<br>";
    
} catch (Exception $e) {
    echo "<p style='color: red; font-weight: bold;'>❌ EXCEÇÃO:</p>";
    echo "<pre style='color: red;'>" . htmlspecialchars($e->getMessage()) . "</pre>";
    die();
}

// ============================================
// TESTE 3: Verificar charset
// ============================================
echo "<h2>TESTE 3: Charset</h2>";

if (!$conn->set_charset("utf8mb4")) {
    echo "<p style='color: orange;'>⚠️ AVISO: Não conseguiu definir charset utf8mb4</p>";
    echo "Erro: " . htmlspecialchars($conn->error) . "<br>";
} else {
    echo "<p style='color: green;'>✅ Charset utf8mb4 definido</p>";
}

// ============================================
// TESTE 4: Listar tabelas
// ============================================
echo "<h2>TESTE 4: Tabelas do Banco</h2>";

$result = $conn->query("SHOW TABLES");

if (!$result) {
    echo "<p style='color: red;'>❌ ERRO ao listar tabelas:</p>";
    echo "<pre style='color: red;'>" . htmlspecialchars($conn->error) . "</pre>";
} else {
    $tabelas = [];
    while ($row = $result->fetch_row()) {
        $tabelas[] = $row[0];
    }
    
    if (empty($tabelas)) {
        echo "<p style='color: orange;'>⚠️ AVISO: Nenhuma tabela encontrada!</p>";
        echo "Banco vazio - precisa executar setup.sql";
    } else {
        echo "<p style='color: green;'>✅ Tabelas encontradas: " . count($tabelas) . "</p>";
        echo "<ul>";
        foreach ($tabelas as $t) {
            echo "<li>" . htmlspecialchars($t) . "</li>";
        }
        echo "</ul>";
    }
}

// ============================================
// TESTE 5: Testar SELECT simples
// ============================================
echo "<h2>TESTE 5: SELECT (Leitura)</h2>";

$result = $conn->query("SELECT COUNT(*) as total FROM transactions");

if (!$result) {
    echo "<p style='color: red;'>❌ ERRO ao fazer SELECT:</p>";
    echo "<pre style='color: red;'>" . htmlspecialchars($conn->error) . "</pre>";
} else {
    $row = $result->fetch_assoc();
    echo "<p style='color: green;'>✅ SELECT funcionando!</p>";
    echo "Total de transações: " . htmlspecialchars($row['total']) . "<br>";
}

// ============================================
// TESTE 6: Testar INSERT simples
// ============================================
echo "<h2>TESTE 6: INSERT (Escrita)</h2>";

$test_id = 'teste-' . time();
$test_desc = 'Teste de INSERT ' . date('Y-m-d H:i:s');

$sql = "INSERT INTO transactions (id, type, amount, description, dueDate, status) 
        VALUES (?, ?, ?, ?, ?, ?)";

$stmt = $conn->prepare($sql);

if (!$stmt) {
    echo "<p style='color: red;'>❌ ERRO ao preparar query:</p>";
    echo "<pre style='color: red;'>" . htmlspecialchars($conn->error) . "</pre>";
} else {
    $type = 'expense';
    $amount = 99.99;
    $dueDate = date('Y-m-d');
    $status = 'pending';
    
    $stmt->bind_param("ssdss", $test_id, $type, $amount, $test_desc, $dueDate, $status);
    
    if ($stmt->execute()) {
        echo "<p style='color: green;'>✅ INSERT funcionando!</p>";
        echo "ID inserido: " . htmlspecialchars($test_id) . "<br>";
        
        // Tentar deletar o teste
        $del_sql = "DELETE FROM transactions WHERE id = ?";
        $del_stmt = $conn->prepare($del_sql);
        $del_stmt->bind_param("s", $test_id);
        $del_stmt->execute();
        $del_stmt->close();
        
        echo "Registro de teste deletado<br>";
    } else {
        echo "<p style='color: red;'>❌ ERRO ao fazer INSERT:</p>";
        echo "<pre style='color: red;'>" . htmlspecialchars($stmt->error) . "</pre>";
    }
    
    $stmt->close();
}

// ============================================
// TESTE 7: Verificar se db.php está incluindo corretamente
// ============================================
echo "<h2>TESTE 7: Incluir db.php</h2>";

// Salvar conexão antes
$test_conn = $conn;

// Fechar conexão anterior
$conn->close();

// Agora tentar incluir db.php
ob_start();
$error = false;

try {
    require_once 'db.php';
} catch (Exception $e) {
    $error = true;
    $error_msg = $e->getMessage();
}

$output = ob_get_clean();

if ($error) {
    echo "<p style='color: red;'>❌ ERRO ao incluir db.php:</p>";
    echo "<pre style='color: red;'>" . htmlspecialchars($error_msg) . "</pre>";
} else if (!empty($output)) {
    echo "<p style='color: orange;'>⚠️ AVISO: db.php gerou output inesperado:</p>";
    echo "<pre style='color: orange;'>" . htmlspecialchars($output) . "</pre>";
} else {
    echo "<p style='color: green;'>✅ db.php incluído sem erros</p>";
}

// ============================================
// RESUMO
// ============================================
echo "<hr>";
echo "<h2>📋 RESUMO</h2>";
echo "<p><strong>Se todos os testes passaram (verde):</strong></p>";
echo "<ul>";
echo "<li>Credenciais estão corretas ✅</li>";
echo "<li>Banco existe ✅</li>";
echo "<li>Tabelas existem ✅</li>";
echo "<li>Permissões funcionam ✅</li>";
echo "</ul>";

echo "<p><strong>Se algum teste falhou (vermelho):</strong></p>";
echo "<ul>";
echo "<li>Veja exatamente qual falhou</li>";
echo "<li>Copie a mensagem de erro</li>";
echo "<li>Me mostre para consertarmos</li>";
echo "</ul>";

echo "<hr>";
echo "<p>Acesse: <code>https://seu-site.com.br/financeiro/api/teste_diagnostico.php</code></p>";
?>
