<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS, PUT, DELETE");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once 'db.php'; // Usa o PDO configurado com $pdo

$action = $_GET['action'] ?? '';
$data = json_decode(file_get_contents("php://input"), true);

// Criação da tabela de usuários se não existir
try {
    $pdo->exec("CREATE TABLE IF NOT EXISTS sys_usuarios (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nome VARCHAR(150),
        email VARCHAR(150) UNIQUE,
        senha VARCHAR(255),
        cargo VARCHAR(50) DEFAULT 'user',
        forcar_troca_senha BOOLEAN DEFAULT FALSE,
        data_criacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )");

    // Adiciona o admin padrão se a tabela estiver vazia
    $stmt = $pdo->query("SELECT COUNT(*) FROM sys_usuarios");
    if ($stmt->fetchColumn() == 0) {
        $hash = password_hash('admin', PASSWORD_DEFAULT);
        $pdo->exec("INSERT INTO sys_usuarios (nome, email, senha, cargo, forcar_troca_senha) VALUES ('Administrador', 'admin@abc.com', '$hash', 'admin', TRUE)");
    }
} catch (PDOException $e) {
    // Ignora erros de privilégios de criar tabela caso o user do mysql n tenha, mas tenta.
}

if ($action === 'login') {
    if (!isset($data['username']) || !isset($data['password'])) {
        echo json_encode(['success' => false, 'message' => 'Usuário e senha são obrigatórios.']);
        exit;
    }

    $email = $data['username'];
    $password = $data['password'];

    $stmt = $pdo->prepare("SELECT id, nome, email, senha, cargo, forcar_troca_senha FROM sys_usuarios WHERE email = ?");
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if ($user && password_verify($password, $user['senha'])) {
        // Sucesso
        echo json_encode([
            'success' => true,
            'user' => [
                'id' => $user['id'],
                'username' => $user['email'],
                'name' => $user['nome'],
                'email' => $user['email'],
                'role' => $user['cargo'],
                'forcePasswordChange' => (bool)$user['forcar_troca_senha']
            ]
        ]);
    } else {
        echo json_encode(['success' => false, 'message' => 'Credenciais incorretas']);
    }
    exit;
}

if ($action === 'register-user' || $action === 'save-user') {
    $nome = $data['name'] ?? '';
    $email = $data['email'] ?? ($data['username'] ?? '');
    $senha = $data['password'] ?? '';
    $cargo = $data['role'] ?? 'user';
    $id = $data['id'] ?? null;
    $forceChange = $data['forcePasswordChange'] ?? false;

    if ($action === 'register-user') {
        if(empty($senha)) {
            echo json_encode(['success' => false, 'message' => 'Senha é obrigatória para o novo usuário.']);
            exit;
        }
        $hash = password_hash($senha, PASSWORD_DEFAULT);
        $stmt = $pdo->prepare("INSERT INTO sys_usuarios (nome, email, senha, cargo, forcar_troca_senha) VALUES (?, ?, ?, ?, ?)");
        if ($stmt->execute([$nome, $email, $hash, $cargo, $forceChange ? 1 : 0])) {
            echo json_encode(['success' => true, 'id' => $pdo->lastInsertId()]);
        } else {
            echo json_encode(['success' => false, 'message' => 'Erro ao criar usuário']);
        }
    } else {
        // save-user
        if (!empty($senha)) {
            $hash = password_hash($senha, PASSWORD_DEFAULT);
            $stmt = $pdo->prepare("UPDATE sys_usuarios SET nome=?, email=?, senha=?, cargo=?, forcar_troca_senha=? WHERE id=?");
            $success = $stmt->execute([$nome, $email, $hash, $cargo, $forceChange ? 1 : 0, $id]);
        } else {
            $stmt = $pdo->prepare("UPDATE sys_usuarios SET nome=?, email=?, cargo=?, forcar_troca_senha=? WHERE id=?");
            $success = $stmt->execute([$nome, $email, $cargo, $forceChange ? 1 : 0, $id]);
        }
        
        echo json_encode(['success' => $success]);
    }
    exit;
}

if ($action === 'get-users') {
    $stmt = $pdo->query("SELECT id, nome as name, email as username, email, cargo as role, forcar_troca_senha as forcePasswordChange FROM sys_usuarios");
    echo json_encode($stmt->fetchAll());
    exit;
}

if ($action === 'delete-user') {
    $id = $_GET['id'] ?? null;
    $stmt = $pdo->prepare("DELETE FROM sys_usuarios WHERE id = ?");
    echo json_encode(['success' => $stmt->execute([$id])]);
    exit;
}

echo json_encode(['success' => false, 'message' => 'Ação inválida']);
?>
