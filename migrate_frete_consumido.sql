-- ============================================================
-- MIGRATION: Adicionar campos de auditoria de frete consumido
-- Execute este script UMA VEZ no banco de dados da hospedagem
-- ============================================================

ALTER TABLE pedidos
  ADD COLUMN IF NOT EXISTS frete_consumido BOOLEAN DEFAULT FALSE COMMENT 'true após planilha de frete importada para este pedido',
  ADD COLUMN IF NOT EXISTS custo_frete_acumulado DECIMAL(10,2) DEFAULT 0 COMMENT 'soma dos custos p/ frete parcelado em 2 importações';
