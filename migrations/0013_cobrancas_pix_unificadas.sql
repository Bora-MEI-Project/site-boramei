-- 0013_cobrancas_pix_unificadas.sql
--
-- Fase 2 da migração de assinaturas, rodada 3: um histórico só de cobranças.
-- O cartão já grava em cobrancas (n8n, desde 07/12/2026); o Pix continua em
-- cobrancas_pix, que é onde a Efí e os fluxos trabalham (o webhook acha o
-- pagamento pelo txid). Até a fase 3, cada Pix é ESPELHADO em cobrancas por uma
-- trigger — os fluxos não mudam.
--
--   cobrancas.origem   checkout (1ª mensalidade) | renovacao (Pix de renovação ou
--                      renovação no cartão) | debito_automatico (Pix Automático)
--   txid da Efí  →  cobrancas.gateway_id (único entre os Pix)
--   status Efí   →  CONCLUIDA = paga | NAO_PAGA, REJEITADA, EXPIRADA, CANCELADA = falhou | resto = pendente
--
-- Se o espelhamento falhar, a gravação em cobrancas_pix segue normalmente (aviso
-- no log) e a falta da cópia aparece na conferência do admin.

ALTER TABLE bora_mei_core.cobrancas
  ADD COLUMN IF NOT EXISTS origem TEXT CHECK (origem IN ('checkout', 'renovacao', 'debito_automatico'));

CREATE UNIQUE INDEX IF NOT EXISTS idx_cobrancas_pix_gateway
  ON bora_mei_core.cobrancas (gateway_id) WHERE metodo = 'pix';

CREATE OR REPLACE FUNCTION bora_mei_core.espelhar_cobranca_pix(p_id BIGINT)
RETURNS VOID
LANGUAGE sql AS $$
  INSERT INTO bora_mei_core.cobrancas
    (assinatura_id, valor_centavos, metodo, status, gateway_id, vencimento, paga_em, origem, created_at)
  SELECT
    (SELECT a.id FROM bora_mei_core.assinaturas a
      WHERE a.usuario_id = cp.usuario_id
      ORDER BY (a.efi_id_rec = cp.id_rec) DESC NULLS LAST,
               (COALESCE(a.status, '') <> 'cancelada') DESC,
               a.id DESC
      LIMIT 1),
    round(cp.valor * 100)::int,
    'pix',
    CASE
      WHEN cp.status = 'CONCLUIDA' THEN 'paga'
      WHEN cp.status IN ('NAO_PAGA', 'REJEITADA', 'EXPIRADA', 'CANCELADA') THEN 'falhou'
      ELSE 'pendente'
    END,
    cp.txid,
    cp.vencimento,
    cp.pago_em,
    CASE cp.tipo WHEN 'cob' THEN 'checkout' WHEN 'cobr' THEN 'debito_automatico' WHEN 'renv' THEN 'renovacao' END,
    COALESCE(cp.created_at, NOW())
  FROM bora_mei_core.cobrancas_pix cp
  WHERE cp.id = p_id
    AND cp.valor > 0
    AND EXISTS (SELECT 1 FROM bora_mei_core.assinaturas a WHERE a.usuario_id = cp.usuario_id)
  ON CONFLICT (gateway_id) WHERE metodo = 'pix' DO UPDATE
    SET status = EXCLUDED.status,
        paga_em = EXCLUDED.paga_em,
        valor_centavos = EXCLUDED.valor_centavos,
        vencimento = EXCLUDED.vencimento,
        origem = EXCLUDED.origem;
$$;

CREATE OR REPLACE FUNCTION bora_mei_core.trg_cobrancas_pix_espelha()
RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    PERFORM bora_mei_core.espelhar_cobranca_pix(NEW.id);
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'espelhar_cobranca_pix(%) falhou: %', NEW.id, SQLERRM;
  END;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS cobrancas_pix_espelha ON bora_mei_core.cobrancas_pix;

CREATE TRIGGER cobrancas_pix_espelha
AFTER INSERT OR UPDATE ON bora_mei_core.cobrancas_pix
FOR EACH ROW
EXECUTE FUNCTION bora_mei_core.trg_cobrancas_pix_espelha();

-- histórico que já existe
SELECT bora_mei_core.espelhar_cobranca_pix(id) FROM bora_mei_core.cobrancas_pix;

-- conferência do admin: inclui Pix sem cópia em cobrancas (ou com status diferente)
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
 WHERE v.n > 1
UNION ALL
-- aqui "em_usuarios" = o que está em cobrancas_pix e "em_assinaturas" = o que está em cobrancas
SELECT cp.usuario_id::int, NULL, 'cobrança Pix ' || cp.txid,
       cp.status,
       c.status
  FROM bora_mei_core.cobrancas_pix cp
  LEFT JOIN bora_mei_core.cobrancas c ON c.metodo = 'pix' AND c.gateway_id = cp.txid
 WHERE cp.valor > 0
   AND (c.id IS NULL
        OR c.status IS DISTINCT FROM CASE
             WHEN cp.status = 'CONCLUIDA' THEN 'paga'
             WHEN cp.status IN ('NAO_PAGA', 'REJEITADA', 'EXPIRADA', 'CANCELADA') THEN 'falhou'
             ELSE 'pendente'
           END);
