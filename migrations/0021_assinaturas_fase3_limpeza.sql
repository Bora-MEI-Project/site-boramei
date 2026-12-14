-- 0021_assinaturas_fase3_limpeza.sql
--
-- Fim da migração de assinaturas. A partir daqui:
--   usuarios     = só cadastro e conta (nome, e-mail, CPF, CNPJ, endereço, WhatsApp, senha, MEI, conta interna)
--   assinaturas  = plano, valor, situação, forma de pagamento, datas, cartão, recorrência Pix, falhas
--   cobrancas    = histórico único de cobranças (cartão e Pix)
-- Nenhum fluxo do n8n nem o site usa mais as colunas de assinatura de usuarios nem cobrancas_pix
-- (verificado em 14/12/2026 antes desta migration).
--
-- 1) Arquivo: antes de apagar, copia o que sai para tabelas _arquivo (consulta histórica; podem ser
--    apagadas quando não fizerem mais falta).
-- 2) Sai a ponte da transição: triggers e funções de sincronização (0011, 0012, 0015, 0016), o espelho
--    do Pix (0013) e as views de conferência.
-- 3) Saem as colunas de assinatura de usuarios e a tabela cobrancas_pix.
-- 4) Uma assinatura viva (não cancelada) por cliente passa a ser garantida pelo banco.

-- 1) arquivo
CREATE TABLE IF NOT EXISTS bora_mei_core.usuarios_assinatura_arquivo AS
SELECT id AS usuario_id, status, plano_ativo, valor_plano, card_id, card_final, card_bandeira, card_nome, card_cpf,
       data_proxima_cobranca, ultimo_pagamento, ultimo_order_id, ultima_falha_cobranca, motivo_falha,
       trial_expira_em, tentativas, efi_id_rec, status_assinatura, assinatura_ativada_em, NOW() AS arquivado_em
  FROM bora_mei_core.usuarios;

CREATE TABLE IF NOT EXISTS bora_mei_core.cobrancas_pix_arquivo AS
SELECT cp.*, NOW() AS arquivado_em FROM bora_mei_core.cobrancas_pix cp;

-- 2) ponte da transição
DROP TRIGGER IF EXISTS usuarios_sincroniza_assinatura ON bora_mei_core.usuarios;
DROP TRIGGER IF EXISTS assinaturas_sincroniza_usuario ON bora_mei_core.assinaturas;
DROP TRIGGER IF EXISTS cobrancas_ultimo_pagamento ON bora_mei_core.cobrancas;
DROP TRIGGER IF EXISTS cobrancas_pix_espelha ON bora_mei_core.cobrancas_pix;

DROP FUNCTION IF EXISTS bora_mei_core.trg_usuarios_sincroniza_assinatura();
DROP FUNCTION IF EXISTS bora_mei_core.trg_assinaturas_sincroniza_usuario();
DROP FUNCTION IF EXISTS bora_mei_core.trg_cobrancas_ultimo_pagamento();
DROP FUNCTION IF EXISTS bora_mei_core.trg_cobrancas_pix_espelha();
DROP FUNCTION IF EXISTS bora_mei_core.sincronizar_assinaturas();
DROP FUNCTION IF EXISTS bora_mei_core.sincronizar_assinatura(INTEGER);
DROP FUNCTION IF EXISTS bora_mei_core.sincronizar_usuario_da_assinatura(INTEGER);
DROP FUNCTION IF EXISTS bora_mei_core.espelhar_cobranca_pix(BIGINT);

DROP VIEW IF EXISTS bora_mei_core.v_assinaturas_divergencias;
DROP VIEW IF EXISTS bora_mei_core.v_assinatura_esperada;

-- 3) colunas de assinatura de usuarios e cobrancas_pix
ALTER TABLE bora_mei_core.usuarios
  DROP COLUMN IF EXISTS status,
  DROP COLUMN IF EXISTS plano_ativo,
  DROP COLUMN IF EXISTS valor_plano,
  DROP COLUMN IF EXISTS card_id,
  DROP COLUMN IF EXISTS card_final,
  DROP COLUMN IF EXISTS card_bandeira,
  DROP COLUMN IF EXISTS card_nome,
  DROP COLUMN IF EXISTS card_cpf,
  DROP COLUMN IF EXISTS data_proxima_cobranca,
  DROP COLUMN IF EXISTS ultimo_pagamento,
  DROP COLUMN IF EXISTS ultimo_order_id,
  DROP COLUMN IF EXISTS ultima_falha_cobranca,
  DROP COLUMN IF EXISTS motivo_falha,
  DROP COLUMN IF EXISTS trial_expira_em,
  DROP COLUMN IF EXISTS tentativas,
  DROP COLUMN IF EXISTS efi_id_rec,
  DROP COLUMN IF EXISTS status_assinatura,
  DROP COLUMN IF EXISTS assinatura_ativada_em;

DROP TABLE IF EXISTS bora_mei_core.cobrancas_pix;

-- 4) uma assinatura viva por cliente
CREATE UNIQUE INDEX IF NOT EXISTS assinaturas_uma_viva_por_cliente
  ON bora_mei_core.assinaturas (usuario_id)
  WHERE COALESCE(status, '') <> 'cancelada';
