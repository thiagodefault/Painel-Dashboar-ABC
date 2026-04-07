-- SQL Setup for ABC Financeiro
-- Execute this in your Hostgator phpMyAdmin

CREATE TABLE IF NOT EXISTS transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    mu_id VARCHAR(50),
    description VARCHAR(255) NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    type ENUM('income', 'expense') NOT NULL,
    status ENUM('pending', 'paid', 'overdue', 'renegotiated') DEFAULT 'pending',
    dueDate DATE,
    competenceDate DATE,
    paymentDate DATE,
    category VARCHAR(100),
    costCenter VARCHAR(100),
    supplier VARCHAR(100),
    account VARCHAR(50),
    isTransfer BOOLEAN DEFAULT FALSE,
    transferId VARCHAR(50),
    entryDate TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Table for audit logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    transaction_id INT,
    action VARCHAR(50),
    user VARCHAR(100),
    details TEXT,
    date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE
);
