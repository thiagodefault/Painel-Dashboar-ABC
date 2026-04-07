# Plano de Execução: Custos, Usuários e E-Mail

## Objetivos
1. **Centro de Custo:** Implementar a hierarquia (Grupo > Subgrupo) permitindo edição livre, mas com dados padrão para Administrativo, Comercial e Financeiro.
2. **Sistema de Login:** Configurar o frontend para consumir a API MySQL do HostGator para senhas, forçando o administrador padrão a criar um novo usuário no primeiro acesso.
3. **Notificações por E-mail:** Criar um endpoint PHP (`send_email.php`) usando SMTP do Zoho, permitindo o disparo de e-mails usando a conta `thiagoapolinario@...`.

## Fases de Implementação

### Fase 1: E-Mail via Zoho SMTP
- Criar `update/api/send_email.php` com suporte a envio utilizando PHPMailer ou sockets para SMTP autenticado (porta 465 ou 587) para os servidores do Zoho.

### Fase 2: Autenticação via HostGator
- O `AuthContext.tsx` será ajustado.
- Criaremos/Editaremos a rotina no HostGator usando `update/api/db.php` para validar o hash da senha de forma segura.
- Adição da obrigação de "Trocar a Senha" no primeiro login.

### Fase 3: Centros de Custo Hierárquicos
- Atualizar banco `db.ts` local para possuir campos `grupo` e `nome` no `centros_custo`.
- Atualizar a UI em `ConfiguracoesPage.tsx` para apresentar as categorias de forma agrupada.
