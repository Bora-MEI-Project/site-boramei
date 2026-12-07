-- 0015_assinaturas_fase3_ponte_inversa.sql
--
-- Fase 3 da migração de assinaturas, rodada 1: assinaturas vira a fonte de verdade.
--
-- Os fluxos do n8n vão passar a gravar direto em assinaturas/cobrancas, UM POR VEZ.
-- Enquanto isso, os fluxos ainda não migrados continuam lendo (e alguns gravando)
-- as colunas de assinatura de usuarios. Para os dois lados conviverem:
--
--   assinaturas → usuarios (NOVA): toda mudança na assinatura viva é copiada para
--       as colunas antigas de usuarios. Fluxo migrado grava só em assinaturas e os
--       não migrados continuam enxergando o dado certo em usuarios.
--   usuarios → assinaturas (0012, continua): fluxo ainda não migrado que grava em
--       usuarios segue refletindo em assinaturas.
--   cobrancas → usuarios.ultimo_pagamento (NOVA): pagamento registrado em cobrancas
--       atualiza a data do último pagamento que os fluxos antigos leem.
--
-- Sem laço: cada ponte só roda quando a gravação veio de um fluxo (pg_trigger_depth() = 1);
-- a cópia feita por uma ponte não dispara a outra de volta.
--
-- Como na 0012, se a cópia falhar a gravação original segue (aviso no log) e a
-- divergência aparece na conferência do admin.
-- Quando todos os fluxos estiverem migrados, a rodada de limpeza remove as três pontes
-- e as colunas de assinatura de usuarios.

-- usuarios ← assinatura viva do cliente (ou 'cancelado' se não restou nenhuma viva)
CREATE OR REPLACE FUNCTION bora_mei_core.sincronizar_usuario_da_assinatura(p_usuario INTEGER)
RETURNS INTEGER
LANGUAGE plpgsql AS $$
DECLARE
  v_n INTEGER;
BEGIN
  UPDATE bora_mei_core.usuarios u
     SET status = CASE
                    -- status antigo equivalente ao da assinatura: mantém (ex.: 'pendente', 'suspenso')
                    WHEN u.status IS NOT NULL
                     AND (CASE u.status
                            WHEN 'ativo' THEN 'ativa'
                            WHEN 'trial' THEN 'trial'
                            WHEN 'aguardando_pagamento' THEN 'inadimplente'
                            WHEN 'suspenso' THEN 'inadimplente'
                            WHEN 'cancelado' THEN 'cancelada'
                          END) IS NOT DISTINCT FROM a.status
                     AND (a.status IS DISTINCT FROM 'inadimplente'
                          OR (u.status = 'suspenso') = (a.proxima_cobranca IS NULL))
                      THEN u.status
                    WHEN a.status = 'ativa' THEN 'ativo'
                    WHEN a.status = 'trial' THEN 'trial'
                    WHEN a.status = 'inadimplente' AND a.proxima_cobranca IS NULL THEN 'suspenso'
                    WHEN a.status = 'inadimplente' THEN 'aguardando_pagamento'
                    WHEN a.status IS NULL THEN 'pendente'
                    ELSE u.status
                  END,
         plano_ativo = CASE
                         WHEN p.codigo IS NULL THEN u.plano_ativo
                         WHEN (CASE WHEN u.plano_ativo ILIKE '%essencial%' THEN 'essencial'
                                    WHEN u.plano_ativo ILIKE '%b_sico%' THEN 'basico' END) = p.codigo
                           THEN u.plano_ativo
                         WHEN p.codigo = 'basico' THEN 'Plano Basico'
                         WHEN p.codigo = 'essencial' THEN 'Plano Essencial'
                         ELSE p.nome
                       END,
         valor_plano = COALESCE(a.valor_centavos, u.valor_plano),
         card_id = COALESCE(a.card_id, u.card_id),
         card_final = COALESCE(a.card_final, u.card_final),
         card_bandeira = COALESCE(a.card_bandeira, u.card_bandeira),
         card_nome = COALESCE(a.card_nome, u.card_nome),
         card_cpf = COALESCE(a.card_cpf, u.card_cpf),
         efi_id_rec = COALESCE(a.efi_id_rec, u.efi_id_rec),
         status_assinatura = CASE WHEN a.efi_id_rec IS NOT NULL THEN a.status_assinatura ELSE u.status_assinatura END,
         data_proxima_cobranca = a.proxima_cobranca,
         trial_expira_em = a.trial_ate::timestamp,
         tentativas = COALESCE(a.tentativas, 0),
         ultimo_order_id = COALESCE(a.ultimo_order_id, u.ultimo_order_id),
         ultima_falha_cobranca = COALESCE(a.ultima_falha_cobranca, u.ultima_falha_cobranca),
         motivo_falha = COALESCE(a.motivo_falha, u.motivo_falha),
         assinatura_ativada_em = COALESCE(a.assinatura_ativada_em, u.assinatura_ativada_em)
    FROM bora_mei_core.v_assinatura_viva a
    LEFT JOIN bora_mei_core.planos p ON p.id = a.plano_id
   WHERE a.usuario_id = u.id
     AND u.id = p_usuario;
  GET DIAGNOSTICS v_n = ROW_COUNT;

  IF v_n = 0 THEN
    -- nenhuma assinatura viva: se o cliente teve alguma (todas canceladas), fica 'cancelado'
    UPDATE bora_mei_core.usuarios u
       SET status = 'cancelado'
     WHERE u.id = p_usuario
       AND u.status IS DISTINCT FROM 'cancelado'
       AND EXISTS (SELECT 1 FROM bora_mei_core.assinaturas a WHERE a.usuario_id = u.id);
    GET DIAGNOSTICS v_n = ROW_COUNT;
  END IF;

  RETURN v_n;
END;
$$;

CREATE OR REPLACE FUNCTION bora_mei_core.trg_assinaturas_sincroniza_usuario()
RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF pg_trigger_depth() > 1 THEN
    RETURN NULL; -- cópia feita pela ponte usuarios → assinaturas: não devolve
  END IF;
  BEGIN
    PERFORM bora_mei_core.sincronizar_usuario_da_assinatura(NEW.usuario_id);
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'sincronizar_usuario_da_assinatura(%) falhou: %', NEW.usuario_id, SQLERRM;
  END;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS assinaturas_sincroniza_usuario ON bora_mei_core.assinaturas;

CREATE TRIGGER assinaturas_sincroniza_usuario
AFTER INSERT OR UPDATE ON bora_mei_core.assinaturas
FOR EACH ROW
EXECUTE FUNCTION bora_mei_core.trg_assinaturas_sincroniza_usuario();

-- a ponte da 0012 ganha a mesma trava: cópia vinda de assinaturas não volta
CREATE OR REPLACE FUNCTION bora_mei_core.trg_usuarios_sincroniza_assinatura()
RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF pg_trigger_depth() > 1 THEN
    RETURN NULL; -- cópia feita pela ponte assinaturas → usuarios: não devolve
  END IF;
  BEGIN
    PERFORM bora_mei_core.sincronizar_assinatura(NEW.id);
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'sincronizar_assinatura(%) falhou: %', NEW.id, SQLERRM;
  END;
  RETURN NULL;
END;
$$;

-- pagamento registrado em cobrancas → usuarios.ultimo_pagamento (lido pela cobrança e pela API do robô)
CREATE OR REPLACE FUNCTION bora_mei_core.trg_cobrancas_ultimo_pagamento()
RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'paga' AND NEW.paga_em IS NOT NULL THEN
    BEGIN
      UPDATE bora_mei_core.usuarios u
         SET ultimo_pagamento = NEW.paga_em::timestamp
        FROM bora_mei_core.assinaturas a
       WHERE a.id = NEW.assinatura_id
         AND u.id = a.usuario_id
         AND (u.ultimo_pagamento IS NULL OR u.ultimo_pagamento < NEW.paga_em::timestamp);
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'ultimo_pagamento da cobranca % falhou: %', NEW.id, SQLERRM;
    END;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS cobrancas_ultimo_pagamento ON bora_mei_core.cobrancas;

CREATE TRIGGER cobrancas_ultimo_pagamento
AFTER INSERT OR UPDATE OF status, paga_em ON bora_mei_core.cobrancas
FOR EACH ROW
EXECUTE FUNCTION bora_mei_core.trg_cobrancas_ultimo_pagamento();
