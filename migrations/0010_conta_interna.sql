-- 0010_conta_interna.sql
--
-- Marca contas internas (equipe e testes) para não entrarem nos números do admin:
-- assinantes pagantes, receita mensal, recebido no mês, pendências de cobrança.
-- Elas continuam funcionando normalmente; só deixam de ser contadas como clientes.

ALTER TABLE bora_mei_core.usuarios
  ADD COLUMN IF NOT EXISTS conta_interna BOOLEAN NOT NULL DEFAULT FALSE;

-- Contas internas existentes hoje: Yuri, Lucas e a conta de teste da Alyne.
UPDATE bora_mei_core.usuarios
   SET conta_interna = TRUE
 WHERE lower(email) IN ('yuri.matos@bmncontabilidade.com', 'lucasandrade16.2006@gmail.com', 'alyne@teste.com');
