-- 0014_view_assinatura_cliente.sql
--
-- Fase 2 da migração de assinaturas, rodada 4: o site passa a ler a assinatura de
-- assinaturas/cobrancas/planos (e não mais das colunas de assinatura de usuarios).
--
-- v_assinatura_cliente: uma linha por cliente com a assinatura viva dele.
--   - de usuarios vem só identificação (nome, e-mail, conta interna, cadastro);
--   - plano pelo catálogo (planos), valor/status/datas pela assinatura;
--   - último pagamento pelo histórico único (cobrancas).
-- Quando a fase 3 remover as colunas de assinatura de usuarios, esta view continua
-- valendo como está.
--
-- situacao (o que o admin mostra):
--   suspensa      inadimplente e sem próxima cobrança (a rotina de cobrança desistiu)
--   aguardando    inadimplente com nova tentativa marcada
--   pendente      checkout feito, 1º pagamento ainda não caiu (status NULL)
--   teste | ativa | cancelada

CREATE OR REPLACE VIEW bora_mei_core.v_assinatura_cliente AS
SELECT
  u.id                       AS usuario_id,
  u.nome,
  u.email,
  u.conta_interna,
  a.id                       AS assinatura_id,
  p.codigo                   AS plano_codigo,
  p.nome                     AS plano,
  a.valor_centavos,
  a.status,
  CASE
    WHEN a.status = 'inadimplente' AND a.proxima_cobranca IS NULL THEN 'suspensa'
    WHEN a.status = 'inadimplente' THEN 'aguardando'
    WHEN a.status IS NULL THEN 'pendente'
    WHEN a.status = 'trial' THEN 'teste'
    ELSE a.status
  END                        AS situacao,
  CASE
    WHEN a.metodo = 'cartao' THEN 'cartao'
    WHEN a.metodo = 'pix' AND a.status_assinatura = 'APROVADA' AND a.efi_id_rec IS NOT NULL THEN 'pix_automatico'
    WHEN a.metodo = 'pix' THEN 'pix'
  END                        AS forma,
  a.card_final,
  a.card_bandeira,
  CASE WHEN a.efi_id_rec IS NOT NULL THEN a.status_assinatura END AS status_recorrencia,
  a.proxima_cobranca,
  a.trial_ate,
  COALESCE(a.tentativas, 0)  AS tentativas,
  a.ultima_falha_cobranca,
  a.motivo_falha,
  a.assinatura_ativada_em,
  (SELECT max(c.paga_em)
     FROM bora_mei_core.cobrancas c
     JOIN bora_mei_core.assinaturas a2 ON a2.id = c.assinatura_id
    WHERE a2.usuario_id = u.id AND c.status = 'paga') AS ultimo_pagamento
FROM bora_mei_core.usuarios u
JOIN bora_mei_core.v_assinatura_viva a ON a.usuario_id = u.id
LEFT JOIN bora_mei_core.planos p ON p.id = a.plano_id;
