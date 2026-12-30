-- 0023_notas_homologacao.sql
--
-- Contas de teste que emitem notas SEMPRE em homologação (sem valor fiscal), em NFS-e e NF-e.
-- Os fluxos do n8n (API NFS-e e API NF-e) leem esta coluna: com ela ligada, a NFS-e vai para a
-- Sefin de produção restrita (tpAmb 2) e a NF-e fica em homologação, sem a passagem automática
-- para produção depois da primeira nota de teste.
--
-- Ligada para: Yuri Matos (conta 11).

ALTER TABLE bora_mei_core.usuarios
  ADD COLUMN IF NOT EXISTS notas_homologacao boolean NOT NULL DEFAULT false;

UPDATE bora_mei_core.usuarios
   SET notas_homologacao = true, updated_at = NOW()
 WHERE id = 11 AND lower(email) = 'yuri.matos@bmncontabilidade.com';

-- NF-e: se a conta já tiver cadastro de emitente, volta para homologação
UPDATE bora_mei_core.nfe_emitentes e
   SET tp_amb = 2, atualizado_em = NOW()
  FROM bora_mei_core.usuarios u
 WHERE u.id = e.usuario_id AND u.notas_homologacao AND e.tp_amb <> 2;
