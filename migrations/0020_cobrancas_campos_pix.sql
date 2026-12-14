-- 0020_cobrancas_campos_pix.sql
--
-- Fase 3 das assinaturas, rodada da cobrancas_pix: os fluxos do Pix (checkout, gerador do Pix
-- Automático, cobrança, webhook da Efí e API do robô) passam a gravar direto em cobrancas.
-- cobrancas recebe os campos que só existiam em cobrancas_pix:
--
--   id_rec          recorrência do Pix Automático na Efí (idRec)
--   status_gateway  status bruto da cobrança na Efí (ATIVA, CRIADA, CONCLUIDA, NAO_PAGA, REJEITADA...);
--                   status continua sendo o resumo usado no admin (pendente / paga / falhou)
--   end_to_end_id   identificador do Pix pago (comprovante do Banco Central)
--   updated_at      última atualização
--
-- As cobranças Pix já existentes (espelhadas pela 0013) recebem esses campos de cobrancas_pix.
-- cobrancas_pix e o espelho saem na rodada de limpeza.

ALTER TABLE bora_mei_core.cobrancas
  ADD COLUMN IF NOT EXISTS id_rec TEXT,
  ADD COLUMN IF NOT EXISTS status_gateway TEXT,
  ADD COLUMN IF NOT EXISTS end_to_end_id TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

UPDATE bora_mei_core.cobrancas c
   SET id_rec = cp.id_rec,
       status_gateway = cp.status,
       end_to_end_id = cp.end_to_end_id,
       updated_at = COALESCE(cp.updated_at, c.created_at)
  FROM bora_mei_core.cobrancas_pix cp
 WHERE c.metodo = 'pix' AND c.gateway_id = cp.txid;

-- o espelho (enquanto existir) também leva os campos novos
CREATE OR REPLACE FUNCTION bora_mei_core.espelhar_cobranca_pix(p_id bigint)
RETURNS void
LANGUAGE sql AS $function$
  INSERT INTO bora_mei_core.cobrancas
    (assinatura_id, valor_centavos, metodo, status, gateway_id, vencimento, paga_em, origem, created_at,
     id_rec, status_gateway, end_to_end_id, updated_at)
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
    COALESCE(cp.created_at, NOW()),
    cp.id_rec, cp.status, cp.end_to_end_id, NOW()
  FROM bora_mei_core.cobrancas_pix cp
  WHERE cp.id = p_id
    AND cp.valor > 0
    AND EXISTS (SELECT 1 FROM bora_mei_core.assinaturas a WHERE a.usuario_id = cp.usuario_id)
  ON CONFLICT (gateway_id) WHERE metodo = 'pix' DO UPDATE
    SET status = EXCLUDED.status,
        paga_em = EXCLUDED.paga_em,
        valor_centavos = EXCLUDED.valor_centavos,
        vencimento = EXCLUDED.vencimento,
        origem = EXCLUDED.origem,
        id_rec = EXCLUDED.id_rec,
        status_gateway = EXCLUDED.status_gateway,
        end_to_end_id = EXCLUDED.end_to_end_id,
        updated_at = NOW();
$function$;
