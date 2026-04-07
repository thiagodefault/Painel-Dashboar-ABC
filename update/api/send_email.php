<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

$data = json_decode(file_get_contents("php://input"), true);

if (!isset($data['to']) || !isset($data['subject']) || !isset($data['body'])) {
    http_response_code(400);
    echo json_encode(['error' => 'Parâmetros inválidos']);
    exit;
}

// Configurações do Zoho Mail (Substitua as informações conforme necessário)
$smtpHost = 'ssl://smtp.zoho.com';
$smtpPort = 465;
$smtpUser = 'thiagoapolinario@vendas.abcdaconstrucao.com.br';
$smtpPass = 'SUA_SENHA_AQUI'; // VOCÊ DEVE ALTERAR ISSO ANTES DE SUBIR PARA O HOSTGATOR

$to = $data['to'];
$subject = $data['subject'];
$body = $data['body'];

function sendSmtpEmail($host, $port, $user, $pass, $to, $subject, $body) {
    if (!($socket = fsockopen($host, $port, $errno, $errstr, 15))) {
        return "Erro de conexão: $errstr ($errno)";
    }

    $log = [];
    
    function serverParse($socket, $expected_response) {
        $serverResponse = '';
        while (substr($serverResponse, 3, 1) != ' ') {
            if (!($serverResponse = fgets($socket, 256))) {
                return false;
            }
        }
        if (!(substr($serverResponse, 0, 3) == $expected_response)) {
            return false;
        }
        return true;
    }

    serverParse($socket, "220");
    
    fwrite($socket, "EHLO localhost\r\n");
    serverParse($socket, "250");
    
    fwrite($socket, "AUTH LOGIN\r\n");
    serverParse($socket, "334");
    
    fwrite($socket, base64_encode($user) . "\r\n");
    serverParse($socket, "334");
    
    fwrite($socket, base64_encode($pass) . "\r\n");
    if(!serverParse($socket, "235")) {
        fclose($socket);
        return "Erro de autenticação no Zoho. Verifique a senha do e-mail.";
    }
    
    fwrite($socket, "MAIL FROM: <" . $user . ">\r\n");
    serverParse($socket, "250");
    
    fwrite($socket, "RCPT TO: <" . $to . ">\r\n");
    serverParse($socket, "250");
    
    fwrite($socket, "DATA\r\n");
    serverParse($socket, "354");
    
    $headers = "From: Painel Financeiro <$user>\r\n";
    $headers .= "To: $to\r\n";
    $headers .= "Subject: =?UTF-8?B?".base64_encode($subject)."?=\r\n";
    $headers .= "MIME-Version: 1.0\r\n";
    $headers .= "Content-Type: text/html; charset=UTF-8\r\n";
    
    $message = $headers . "\r\n" . $body . "\r\n.\r\n";
    
    fwrite($socket, $message);
    if (!serverParse($socket, "250")) {
        fclose($socket);
        return "Erro no envio dos dados de e-mail.";
    }
    
    fwrite($socket, "QUIT\r\n");
    fclose($socket);
    
    return true;
}

if ($smtpPass === 'SUA_SENHA_AQUI') {
    http_response_code(500);
    echo json_encode(['error' => 'A senha do E-mail Zoho não foi configurada. Edite o send_email.php no HostGator.']);
    exit;
}

$result = sendSmtpEmail($smtpHost, $smtpPort, $smtpUser, $smtpPass, $to, $subject, $body);

if ($result === true) {
    echo json_encode(['success' => true, 'message' => 'E-mail enviado com sucesso via Zoho!']);
} else {
    http_response_code(500);
    // Para não expor detalhes críticos na tela, envia erro consolidado
    echo json_encode(['error' => 'Falha SMTP Zoho: ' . $result]);
}
?>
