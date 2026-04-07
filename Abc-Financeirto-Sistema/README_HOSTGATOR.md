# Guia de Migração para Hostgator (PHP)

Este guia explica como migrar o sistema financeiro ABC para a sua hospedagem compartilhada na Hostgator, eliminando a dependência do Render e do Node.js.

## Estrutura de Pastas Recomendada
No seu FTP (pasta `public_html`), crie a seguinte estrutura:
- `api/` -> Coloque os arquivos PHP (`db.php`, `api.php`)
- `dist/` -> Coloque os arquivos gerados pelo comando `npm run build` do seu projeto React.

## Passo 1: Configurar o Banco de Dados no Hostgator
1. Acesse o **cPanel** da Hostgator.
2. Vá em **Bancos de Dados MySQL**.
3. Crie um banco chamado `seucosme_financeiro`.
4. Crie um usuário chamado `seucosme_abcdaconstrucaoit` e defina uma senha.
5. Adicione o usuário ao banco de dados com **TODOS OS PRIVILÉGIOS**.
6. Vá ao **phpMyAdmin**, selecione o banco e execute o script SQL localizado em `sql/setup.sql`.

## Passo 2: Configurar o Backend PHP
1. Edite o arquivo `php/db.php` com a senha que você criou.
2. Suba a pasta `php/` para o seu servidor (pode renomear para `api/`).

## Passo 3: Preparar o Frontend React
1. No seu computador, execute `npm run build`.
2. Isso gerará uma pasta `dist/`.
3. Suba o conteúdo de `dist/` para a raiz da sua `public_html`.
4. **Importante:** Você precisará ajustar as chamadas de API no código React para apontar para os seus arquivos `.php`.

## Diferença entre Node.js (Render) e PHP (Hostgator)
- **Node.js:** O servidor fica rodando o tempo todo (mais rápido, mas exige Render/VPS).
- **PHP:** O servidor processa cada requisição individualmente (funciona em qualquer hospedagem simples).

## Verificação de Salvamento
Com as alterações que fiz hoje, o sistema no Render já está tentando salvar no seu banco da Hostgator. Se você ver os dados aparecendo no seu phpMyAdmin, significa que a conexão está correta!
