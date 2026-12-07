-- 0011_assinaturas_fase2_sincronizacao.sql
--
-- Fase 2 da migração de assinaturas (ver 0004), rodada 1: preparar a tabela
-- assinaturas para virar a fonte de verdade, SEM mexer ainda nos fluxos do n8n
-- (que continuam gravando em usuarios).
--
--   v_assinatura_esperada        como a assinatura viva de cada cliente deveria
--                                estar, calculada a partir de usuarios (regra
--                                única, usada pela sincronização e pela conferência)
--   sincronizar_assinaturas()    cria a assinatura que falta (ex.: pré-cadastros),
--                                atualiza a viva quando diverge e cadastra em
--                                metodos_pagamento os cartões que faltam.
--                                Idempotente: pode rodar todo dia até os fluxos
--                                gravarem direto em assinaturas.
--   v_assinaturas_divergencias   campo a campo, onde usuarios e assinaturas não
--                                batem (usada no admin, /admin/assinaturas)
--
-- "Assinatura viva" = a mais recente do cliente que não está cancelada.
-- O índice de "uma assinatura viva por cliente" fica para a rodada 2: hoje o
-- checkout Pix cria a assinatura nova antes de encerrar a do teste grátis.
--
-- Status: usuarios.status → assinaturas.status
--   ativo → ativa | trial → trial | aguardando_pagamento, suspenso → inadimplente
--   cancelado → cancelada | pendente (1º pagamento ainda não caiu) → NULL

CREATE OR REPLACE VIEW bora_mei_core.v_assinatura_esperada AS
SELECT
  u.id AS usuario_id,
  CASE u.status
    WHEN 'ativo' THEN 'ativa'
    WHEN 'trial' THEN 'trial'
    WHEN 'aguardando_pagamento' THEN 'inadimplente'
    WHEN 'suspenso' THEN 'inadimplente'
    WHEN 'cancelado' THEN 'cancelada'
  END AS status,
  p.id AS plano_id,
  COALESCE(NULLIF(u.valor_plano, 0), p.valor_centavos) AS valor_centavos,
  CASE WHEN u.card_id IS NOT NULL THEN 'cartao' WHEN u.efi_id_rec IS NOT NULL THEN 'pix' END AS metodo,
  u.data_proxima_cobranca AS proxima_cobranca,
  u.trial_expira_em::timestamptz AS trial_ate,
  u.efi_id_rec,
  CASE WHEN u.efi_id_rec IS NOT NULL THEN u.status_assinatura END AS status_recorrencia,
  u.card_id,
  u.card_final,
  u.card_bandeira,
  mp.id AS metodo_pagamento_id,
  COALESCE(u.tentativas, 0) AS tentativas,
  u.ultimo_order_id,
  u.ultima_falha_cobranca,
  u.motivo_falha,
  u.assinatura_ativada_em
FROM bora_mei_core.usuarios u
LEFT JOIN bora_mei_core.planos p
       ON p.codigo = CASE
                       WHEN u.plano_ativo ILIKE '%essencial%' THEN 'essencial'
                       WHEN u.plano_ativo ILIKE '%b_sico%'    THEN 'basico'
                     END
LEFT JOIN bora_mei_core.metodos_pagamento mp
       ON mp.gateway = 'pagbank' AND mp.token = u.card_id
WHERE u.plano_ativo IS NOT NULL
  AND u.status IN ('ativo', 'trial', 'aguardando_pagamento', 'suspenso', 'pendente', 'cancelado');

CREATE OR REPLACE VIEW bora_mei_core.v_assinatura_viva AS
SELECT DISTINCT ON (a.usuario_id) a.*
  FROM bora_mei_core.assinaturas a
 WHERE COALESCE(a.status, '') <> 'cancelada'
 ORDER BY a.usuario_id, a.id DESC;

CREATE OR REPLACE FUNCTION bora_mei_core.sincronizar_assinaturas()
RETURNS TABLE (cartoes_cadastrados INTEGER, assinaturas_criadas INTEGER, assinaturas_atualizadas INTEGER)
LANGUAGE plpgsql AS $$
DECLARE
  v_cartoes INTEGER;
  v_criadas INTEGER;
  v_atualizadas INTEGER;
BEGIN
  -- cartões que ainda não estão em metodos_pagamento
  INSERT INTO bora_mei_core.metodos_pagamento (usuario_id, gateway, token, bandeira, final, created_at)
  SELECT u.id, 'pagbank', u.card_id, u.card_bandeira, LEFT(u.card_final, 4),
         COALESCE(u.assinatura_ativada_em, u.created_at, NOW())::timestamptz
    FROM bora_mei_core.usuarios u
   WHERE u.card_id IS NOT NULL
  ON CONFLICT (gateway, token) DO NOTHING;
  GET DIAGNOSTICS v_cartoes = ROW_COUNT;

  -- clientes com plano e sem assinatura viva (ex.: pré-cadastros em teste grátis)
  INSERT INTO bora_mei_core.assinaturas (
    usuario_id, tipo, plano_id, valor_centavos, metodo, status, trial_ate, proxima_cobranca,
    efi_id_rec, status_assinatura, card_id, card_final, card_bandeira, metodo_pagamento_id,
    tentativas, ultimo_order_id, ultima_falha_cobranca, motivo_falha, assinatura_ativada_em,
    created_at, updated_at)
  SELECT e.usuario_id,
         CASE e.metodo WHEN 'cartao' THEN 'cartão' WHEN 'pix' THEN 'pix' END,
         e.plano_id, e.valor_centavos, e.metodo, e.status, e.trial_ate, e.proxima_cobranca,
         e.efi_id_rec, e.status_recorrencia, e.card_id, e.card_final, e.card_bandeira, e.metodo_pagamento_id,
         e.tentativas, e.ultimo_order_id, e.ultima_falha_cobranca, e.motivo_falha, e.assinatura_ativada_em,
         COALESCE((SELECT u.created_at FROM bora_mei_core.usuarios u WHERE u.id = e.usuario_id), NOW()),
         NOW()
    FROM bora_mei_core.v_assinatura_esperada e
   WHERE e.status IS DISTINCT FROM 'cancelada'
     AND NOT EXISTS (SELECT 1 FROM bora_mei_core.v_assinatura_viva v WHERE v.usuario_id = e.usuario_id);
  GET DIAGNOSTICS v_criadas = ROW_COUNT;

  -- assinatura viva com algum campo diferente do esperado
  UPDATE bora_mei_core.assinaturas a
     SET plano_id = COALESCE(e.plano_id, a.plano_id),
         valor_centavos = COALESCE(e.valor_centavos, a.valor_centavos),
         metodo = COALESCE(e.metodo, a.metodo),
         status = e.status,
         trial_ate = e.trial_ate,
         proxima_cobranca = e.proxima_cobranca,
         efi_id_rec = COALESCE(e.efi_id_rec, a.efi_id_rec),
         status_assinatura = CASE WHEN e.efi_id_rec IS NOT NULL THEN e.status_recorrencia ELSE a.status_assinatura END,
         card_id = COALESCE(e.card_id, a.card_id),
         card_final = COALESCE(e.card_final, a.card_final),
         card_bandeira = COALESCE(e.card_bandeira, a.card_bandeira),
         metodo_pagamento_id = COALESCE(e.metodo_pagamento_id, a.metodo_pagamento_id),
         tentativas = e.tentativas,
         ultimo_order_id = COALESCE(e.ultimo_order_id, a.ultimo_order_id),
         ultima_falha_cobranca = COALESCE(e.ultima_falha_cobranca, a.ultima_falha_cobranca),
         motivo_falha = COALESCE(e.motivo_falha, a.motivo_falha),
         assinatura_ativada_em = COALESCE(e.assinatura_ativada_em, a.assinatura_ativada_em),
         cancelada_em = CASE WHEN e.status = 'cancelada' THEN COALESCE(a.cancelada_em, NOW()) ELSE a.cancelada_em END,
         updated_at = NOW()
    FROM bora_mei_core.v_assinatura_esperada e
    JOIN bora_mei_core.v_assinatura_viva v ON v.usuario_id = e.usuario_id
   WHERE a.id = v.id
     AND (   a.status IS DISTINCT FROM e.status
          OR a.proxima_cobranca IS DISTINCT FROM e.proxima_cobranca
          OR a.trial_ate IS DISTINCT FROM e.trial_ate
          OR (e.plano_id IS NOT NULL AND a.plano_id IS DISTINCT FROM e.plano_id)
          OR (e.valor_centavos IS NOT NULL AND a.valor_centavos IS DISTINCT FROM e.valor_centavos)
          OR (e.metodo IS NOT NULL AND a.metodo IS DISTINCT FROM e.metodo)
          OR (e.efi_id_rec IS NOT NULL AND (a.efi_id_rec IS DISTINCT FROM e.efi_id_rec
                                            OR a.status_assinatura IS DISTINCT FROM e.status_recorrencia))
          OR (e.card_id IS NOT NULL AND a.card_id IS DISTINCT FROM e.card_id)
          OR (e.metodo_pagamento_id IS NOT NULL AND a.metodo_pagamento_id IS DISTINCT FROM e.metodo_pagamento_id)
          OR a.tentativas IS DISTINCT FROM e.tentativas
          OR (e.ultimo_order_id IS NOT NULL AND a.ultimo_order_id IS DISTINCT FROM e.ultimo_order_id)
          OR (e.ultima_falha_cobranca IS NOT NULL AND a.ultima_falha_cobranca IS DISTINCT FROM e.ultima_falha_cobranca)
          OR (e.assinatura_ativada_em IS NOT NULL AND a.assinatura_ativada_em IS DISTINCT FROM e.assinatura_ativada_em));
  GET DIAGNOSTICS v_atualizadas = ROW_COUNT;

  RETURN QUERY SELECT v_cartoes, v_criadas, v_atualizadas;
END;
$$;

-- Onde usuarios (o que os fluxos gravam hoje) e a assinatura viva não batem.
-- Depois da sincronização fica vazia; volta a ter linhas sempre que um fluxo
-- muda usuarios sem mudar assinaturas — é o que a rodada 2 vai eliminar.
CREATE OR REPLACE VIEW bora_mei_core.v_assinaturas_divergencias AS
WITH par AS (
  SELECT e.*, v.id AS assinatura_id,
         v.status AS a_status, v.proxima_cobranca AS a_proxima, v.metodo AS a_metodo,
         v.valor_centavos AS a_valor, v.plano_id AS a_plano, v.efi_id_rec AS a_rec,
         v.status_assinatura AS a_status_rec, v.card_id AS a_card, v.card_final AS a_card_final, v.trial_ate AS a_trial
    FROM bora_mei_core.v_assinatura_esperada e
    LEFT JOIN bora_mei_core.v_assinatura_viva v ON v.usuario_id = e.usuario_id
   WHERE e.status IS DISTINCT FROM 'cancelada'
),
vivas AS (
  SELECT usuario_id, count(*) AS n
    FROM bora_mei_core.assinaturas
   WHERE COALESCE(status, '') <> 'cancelada'
   GROUP BY usuario_id
)
SELECT p.usuario_id, p.assinatura_id, d.campo, d.em_usuarios, d.em_assinaturas
  FROM par p
 CROSS JOIN LATERAL (VALUES
   ('sem assinatura viva', 'cliente com plano', NULL::text, p.assinatura_id IS NULL),
   ('status', p.status, p.a_status, p.assinatura_id IS NOT NULL AND p.a_status IS DISTINCT FROM p.status),
   ('próxima cobrança', p.proxima_cobranca::text, p.a_proxima::text, p.assinatura_id IS NOT NULL AND p.a_proxima IS DISTINCT FROM p.proxima_cobranca),
   ('fim do teste', p.trial_ate::date::text, p.a_trial::date::text, p.assinatura_id IS NOT NULL AND p.a_trial::date IS DISTINCT FROM p.trial_ate::date),
   ('forma de pagamento', p.metodo, p.a_metodo, p.assinatura_id IS NOT NULL AND p.metodo IS NOT NULL AND p.a_metodo IS DISTINCT FROM p.metodo),
   ('valor', p.valor_centavos::text, p.a_valor::text, p.assinatura_id IS NOT NULL AND p.valor_centavos IS NOT NULL AND p.a_valor IS DISTINCT FROM p.valor_centavos),
   ('plano', p.plano_id::text, p.a_plano::text, p.assinatura_id IS NOT NULL AND p.plano_id IS NOT NULL AND p.a_plano IS DISTINCT FROM p.plano_id),
   ('recorrência Pix', p.efi_id_rec, p.a_rec, p.assinatura_id IS NOT NULL AND p.efi_id_rec IS NOT NULL AND p.a_rec IS DISTINCT FROM p.efi_id_rec),
   ('status da recorrência Pix', p.status_recorrencia, p.a_status_rec, p.assinatura_id IS NOT NULL AND p.efi_id_rec IS NOT NULL AND p.a_status_rec IS DISTINCT FROM p.status_recorrencia),
   ('cartão', 'final ' || p.card_final, 'final ' || p.a_card_final, p.assinatura_id IS NOT NULL AND p.card_id IS NOT NULL AND p.a_card IS DISTINCT FROM p.card_id)
 ) AS d(campo, em_usuarios, em_assinaturas, diverge)
 WHERE d.diverge
UNION ALL
SELECT v.usuario_id, NULL, 'mais de uma assinatura viva', v.n::text || ' vivas', NULL
  FROM vivas v
 WHERE v.n > 1;

SELECT * FROM bora_mei_core.sincronizar_assinaturas();
