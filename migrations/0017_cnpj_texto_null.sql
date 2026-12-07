-- 0017_cnpj_texto_null.sql
--
-- Seis pré-cadastros de set/out/2026 ficaram com o CNPJ gravado como o TEXTO 'null' (e não vazio):
-- o pré-cadastro antigo passava os parâmetros separados por vírgula e o "null" virava string.
-- (Corrigido na fase 3: o pré-cadastro passou a mandar os parâmetros como lista.)
-- Fluxos que leem o CNPJ (guia do MEI, NF-e, NFS-e) tratariam 'null' como um CNPJ. Vira vazio.
UPDATE bora_mei_core.usuarios
   SET cnpj = NULL, updated_at = NOW()
 WHERE lower(trim(cnpj)) IN ('null', 'undefined', '');
