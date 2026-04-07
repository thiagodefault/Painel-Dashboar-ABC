-- Banco de Dados: seucosme_sistema

-- 1. Tabela de Configurações do Sistema
CREATE TABLE IF NOT EXISTS configuracoes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    chave VARCHAR(100) NOT NULL UNIQUE,
    valor TEXT NOT NULL
);

-- 2. Tabela de Contas a Pagar
CREATE TABLE IF NOT EXISTS contas_pagar (
    id VARCHAR(50) PRIMARY KEY,
    data_cadastro VARCHAR(20),
    data_pagamento VARCHAR(20),
    beneficiario VARCHAR(255),
    valor DECIMAL(10,2),
    pago BOOLEAN DEFAULT FALSE
);

-- 3. Tabela de Recebimentos (Fluxo de Caixa)
CREATE TABLE IF NOT EXISTS recebimentos (
    id VARCHAR(50) PRIMARY KEY,
    data_cadastro VARCHAR(20),
    data_recebimento VARCHAR(20),
    origem VARCHAR(255),
    valor DECIMAL(10,2),
    recebido BOOLEAN DEFAULT FALSE
);

-- 4. Tabela de Meses (MesConferencia)
CREATE TABLE IF NOT EXISTS meses_referencia (
    mes_referencia VARCHAR(7) PRIMARY KEY, -- Formato: YYYY-MM
    data_fechamento DATETIME NULL
);

-- 5. Tabela de Pedidos
CREATE TABLE IF NOT EXISTS pedidos (
    id VARCHAR(100) PRIMARY KEY,
    mes_referencia VARCHAR(7),
    data VARCHAR(20),
    canal VARCHAR(100),
    vendedor VARCHAR(100),
    total DECIMAL(10,2),
    frete DECIMAL(10,2),
    is_cancelado BOOLEAN DEFAULT FALSE,
    is_ocorrencia BOOLEAN DEFAULT FALSE,
    id_pedido_mestre VARCHAR(100),
    margem_inicial DECIMAL(10,2), -- Adicionado para calcular lucro real
    margem_original DECIMAL(10,2),
    margem_original_pct DECIMAL(10,4),
    credito DECIMAL(10,2) DEFAULT 0,
    debito DECIMAL(10,2) DEFAULT 0,
    margem_ajustada DECIMAL(10,2),
    confirmado BOOLEAN DEFAULT FALSE,
    qtd_cobrancas_frete INT DEFAULT 0, -- Adicionado para auditoria de frete
    origem_margem_cancelado VARCHAR(50), -- Adicionado para distinguir se origem é planilha ou ajuste abc
    
    -- Logistica
    custo_frete_real DECIMAL(10,2) DEFAULT 0,
    custo_rota DECIMAL(10,2) DEFAULT 0,
    custo_total_logistico DECIMAL(10,2) DEFAULT 0,
    peso_real DECIMAL(10,2) DEFAULT 0,
    credito_montagens DECIMAL(10,2) DEFAULT 0,
    debito_montagens DECIMAL(10,2) DEFAULT 0,
    saldo_pedido_logistico DECIMAL(10,2) DEFAULT 0,
    vazamento_frete DECIMAL(10,2) DEFAULT 0,
    
    status_entrega VARCHAR(100),
    is_divergente BOOLEAN DEFAULT FALSE,
    valor_apoio DECIMAL(10,2) DEFAULT 0,
    margem_deduzida_cancelamento DECIMAL(10,2) DEFAULT 0,
    margem_deduzida_devolucao DECIMAL(10,2) DEFAULT 0,
    is_devolvido BOOLEAN DEFAULT FALSE,
    alerta_frete_duplicado BOOLEAN DEFAULT FALSE,
    peso_kg DECIMAL(10,2) DEFAULT 0,
    mkt DECIMAL(10,2) DEFAULT 0,
    cac DECIMAL(10,2) DEFAULT 0,
    filial VARCHAR(100),
    status_ocorrencia VARCHAR(100),
    tipo_ocorrencia VARCHAR(100),
    cmv DECIMAL(10,2) DEFAULT 0,
    royalties_cobrados DECIMAL(10,2) DEFAULT 0,  -- Novo
    taxa_financeira_cobrada DECIMAL(10,2) DEFAULT 0, -- Novo
    total_franquia DECIMAL(10,2) DEFAULT 0, -- Novo
    total_televendas DECIMAL(10,2) DEFAULT 0, -- Novo
    is_cadastro_inconsistente BOOLEAN DEFAULT FALSE, -- Novo
    usou_credito BOOLEAN DEFAULT FALSE, -- Novo
    mu_origem_credito VARCHAR(100), -- Novo
    frete_consumido BOOLEAN DEFAULT FALSE,          -- true após planilha de frete importada
    custo_frete_acumulado DECIMAL(10,2) DEFAULT 0,  -- soma dos custos p/ frete parcelado em 2x
    modalidade_manual VARCHAR(50),
    modalidade_autodetect VARCHAR(50),

    FOREIGN KEY (mes_referencia) REFERENCES meses_referencia(mes_referencia) ON DELETE CASCADE
);

-- 6. Tabela de Ajustes Extras (vinculados a um mês)
CREATE TABLE IF NOT EXISTS ajustes_extras (
    id VARCHAR(50) PRIMARY KEY,
    mes_referencia VARCHAR(7),
    descricao VARCHAR(255),
    valor DECIMAL(10,2),
    tipo VARCHAR(20), -- 'credito' ou 'debito'
    pedido_mu VARCHAR(50),
    data VARCHAR(20),
    FOREIGN KEY (mes_referencia) REFERENCES meses_referencia(mes_referencia) ON DELETE CASCADE
);

-- 7. Tabela de Histórico de Ajustes de Margem (ABC e outros)
CREATE TABLE IF NOT EXISTS historico_ajustes_margem (
    id VARCHAR(50) PRIMARY KEY,
    pedido_id VARCHAR(100),
    valor DECIMAL(10,2) NOT NULL,
    tipo_ajuste VARCHAR(100), -- 'ABC', 'Cancelamento_Manual', etc
    data TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    usuario VARCHAR(100),
    descricao TEXT,
    FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE
);

-- 8. Tabela de Ocorrências e Devoluções
CREATE TABLE IF NOT EXISTS ocorrencias_devolucao (
    id VARCHAR(50) PRIMARY KEY,
    pedido_original_id VARCHAR(100),
    pedido_substituto_id VARCHAR(100),
    diferenca_margem DECIMAL(10,2),
    valor_estorno_manual DECIMAL(10,2) DEFAULT 0, -- Novo
    status_validacao VARCHAR(50) DEFAULT 'PENDENTE', -- 'PENDENTE', 'VALIDADO'
    mes_referencia_original VARCHAR(7),
    data_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (pedido_original_id) REFERENCES pedidos(id) ON DELETE CASCADE
);
