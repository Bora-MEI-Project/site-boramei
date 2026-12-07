-- 0012_assinaturas_fase2_trigger.sql
--
-- Fase 2 da migração de assinaturas, rodada 2: manter assinaturas igual a
-- usuarios o tempo todo, sem depender de cada fluxo lembrar de gravar nas duas.
--
-- Hoje 13 nós do n8n (checkout, cobrança, webhooks da Efí, gerador, pré-cadastro,
-- API de assinatura) e o próprio site gravam em usuarios. Em vez de duplicar a
-- gravação em cada um, uma trigger em usuarios sincroniza a assinatura viva do
-- cliente a cada mudança, com a mesma regra da 0011 (v_assinatura_esperada).
-- É a ponte da transição: na fase 3 os fluxos passam a gravar direto em
-- assinaturas e as colunas de usuarios (e esta trigger) saem.
--
-- Se a sincronização falhar por qualquer motivo, a gravação em usuarios segue
-- normalmente (um aviso vai para o log) — cobrança e pagamento nunca são
-- bloqueados por ela; a divergência aparece na conferência do admin.

-- Recorrência Pix criada e ainda sem resposta da Efí = 'pendente' (o checkout não grava esse
-- status em usuarios; antes a conferência acusava divergência até o pagamento cair).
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
  CASE WHEN u.efi_id_rec IS NOT NULL THEN COALESCE(u.status_assinatura, 'pendente') END AS status_recorrencia,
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

-- sincronização de um cliente só (NULL = todos), mesma lógica da 0011
CREATE OR REPLACE FUNCTION bora_mei_core.sincronizar_assinatura(p_usuario INTEGER)
RETURNS TABLE (cartoes_cadastrados INTEGER, assinaturas_criadas INTEGER, assinaturas_atualizadas INTEGER)
LANGUAGE plpgsql AS $$
DECLARE
  v_cartoes INTEGER;
  v_criadas INTEGER;
  v_atualizadas INTEGER;
BEGIN
  INSERT INTO bora_mei_core.metodos_pagamento (usuario_id, gateway, token, bandeira, final, created_at)
  SELECT u.id, 'pagbank', u.card_id, u.card_bandeira, LEFT(u.card_final, 4),
         COALESCE(u.assinatura_ativada_em, u.created_at, NOW())::timestamptz
    FROM bora_mei_core.usuarios u
   WHERE u.card_id IS NOT NULL AND (p_usuario IS NULL OR u.id = p_usuario)
  ON CONFLICT (gateway, token) DO NOTHING;
  GET DIAGNOSTICS v_cartoes = ROW_COUNT;

  INSERT INTO bora_mei_core.assinaturas (
    usuario_id, tipo, plano_id, valor_centavos, metodo, status, trial_ate, proxima_cobranca,
    efi_id_rec, status_assinatura, card_id, card_final, card_bandeira, metodo_pagamento_id,
    tentativas, ultimo_order_id, ultima_falha_cobranca, motivo_falha, assinatura_ativada_em,
    created_at, updated_at)
  SELECT e.usuario_id,
         CASE e.metodo WHEN 'cartao' THEN 'cartão' WHEN 'pix' THEN 'pix' END,
         e.plano_id, e.valor_centavos, e.metodo, e.status, e.trial_ate, e.proxima_cobranca,
         e.efi_id_rec, e.status_recorrencia, e.card_id, e.card_final, e.card_bandeira,
         (SELECT mp.id FROM bora_mei_core.metodos_pagamento mp WHERE mp.gateway = 'pagbank' AND mp.token = e.card_id),
         e.tentativas, e.ultimo_order_id, e.ultima_falha_cobranca, e.motivo_falha, e.assinatura_ativada_em,
         COALESCE((SELECT u.created_at FROM bora_mei_core.usuarios u WHERE u.id = e.usuario_id), NOW()),
         NOW()
    FROM bora_mei_core.v_assinatura_esperada e
   WHERE (p_usuario IS NULL OR e.usuario_id = p_usuario)
     AND e.status IS DISTINCT FROM 'cancelada'
     AND NOT EXISTS (SELECT 1 FROM bora_mei_core.v_assinatura_viva v WHERE v.usuario_id = e.usuario_id);
  GET DIAGNOSTICS v_criadas = ROW_COUNT;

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
         metodo_pagamento_id = COALESCE(
           (SELECT mp.id FROM bora_mei_core.metodos_pagamento mp WHERE mp.gateway = 'pagbank' AND mp.token = e.card_id),
           a.metodo_pagamento_id),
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
     AND (p_usuario IS NULL OR e.usuario_id = p_usuario)
     AND (   a.status IS DISTINCT FROM e.status
          OR a.proxima_cobranca IS DISTINCT FROM e.proxima_cobranca
          OR a.trial_ate IS DISTINCT FROM e.trial_ate
          OR (e.plano_id IS NOT NULL AND a.plano_id IS DISTINCT FROM e.plano_id)
          OR (e.valor_centavos IS NOT NULL AND a.valor_centavos IS DISTINCT FROM e.valor_centavos)
          OR (e.metodo IS NOT NULL AND a.metodo IS DISTINCT FROM e.metodo)
          OR (e.efi_id_rec IS NOT NULL AND (a.efi_id_rec IS DISTINCT FROM e.efi_id_rec
                                            OR a.status_assinatura IS DISTINCT FROM e.status_recorrencia))
          OR (e.card_id IS NOT NULL AND a.card_id IS DISTINCT FROM e.card_id)
          OR a.tentativas IS DISTINCT FROM e.tentativas
          OR (e.ultimo_order_id IS NOT NULL AND a.ultimo_order_id IS DISTINCT FROM e.ultimo_order_id)
          OR (e.ultima_falha_cobranca IS NOT NULL AND a.ultima_falha_cobranca IS DISTINCT FROM e.ultima_falha_cobranca)
          OR (e.assinatura_ativada_em IS NOT NULL AND a.assinatura_ativada_em IS DISTINCT FROM e.assinatura_ativada_em));
  GET DIAGNOSTICS v_atualizadas = ROW_COUNT;

  RETURN QUERY SELECT v_cartoes, v_criadas, v_atualizadas;
END;
$$;

-- a de todos os clientes (0011) passa a usar a mesma função
CREATE OR REPLACE FUNCTION bora_mei_core.sincronizar_assinaturas()
RETURNS TABLE (cartoes_cadastrados INTEGER, assinaturas_criadas INTEGER, assinaturas_atualizadas INTEGER)
LANGUAGE sql AS $$
  SELECT * FROM bora_mei_core.sincronizar_assinatura(NULL);
$$;

CREATE OR REPLACE FUNCTION bora_mei_core.trg_usuarios_sincroniza_assinatura()
RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    PERFORM bora_mei_core.sincronizar_assinatura(NEW.id);
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'sincronizar_assinatura(%) falhou: %', NEW.id, SQLERRM;
  END;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS usuarios_sincroniza_assinatura ON bora_mei_core.usuarios;

CREATE TRIGGER usuarios_sincroniza_assinatura
AFTER INSERT OR UPDATE OF status, plano_ativo, valor_plano, card_id, card_final, card_bandeira, efi_id_rec,
                          status_assinatura, data_proxima_cobranca, trial_expira_em, tentativas,
                          ultimo_order_id, ultima_falha_cobranca, motivo_falha, assinatura_ativada_em
ON bora_mei_core.usuarios
FOR EACH ROW
EXECUTE FUNCTION bora_mei_core.trg_usuarios_sincroniza_assinatura();

-- Uma assinatura viva por cliente: as que hoje estão duplicadas (se houver)
-- ficam só com a mais recente viva; as outras são encerradas.
UPDATE bora_mei_core.assinaturas a
   SET status = 'cancelada', status_assinatura = COALESCE(a.status_assinatura, 'substituida'),
       cancelada_em = NOW(), motivo_cancelamento = 'Substituída (duplicada, migration 0012)', updated_at = NOW()
 WHERE COALESCE(a.status, '') <> 'cancelada'
   AND EXISTS (SELECT 1 FROM bora_mei_core.assinaturas b
                WHERE b.usuario_id = a.usuario_id AND COALESCE(b.status, '') <> 'cancelada' AND b.id > a.id);

SELECT * FROM bora_mei_core.sincronizar_assinaturas();
