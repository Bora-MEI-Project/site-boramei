-- 0022_papel_admin.sql
--
-- Acesso ao /admin passa a ser um papel gravado no banco (usuarios.papel), não uma lista de e-mails
-- no código. Só se torna admin por esta coluna, alterada direto no banco (nenhuma tela ou API do
-- site grava nela). O site confere o papel a cada acesso (src/lib/adminAuth.ts).
--
-- Admins iniciais: Lucas Andrade (conta 12) e Yuri Matos (conta 11).

ALTER TABLE bora_mei_core.usuarios
  ADD COLUMN IF NOT EXISTS papel text NOT NULL DEFAULT 'cliente';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'usuarios_papel_valido') THEN
    ALTER TABLE bora_mei_core.usuarios
      ADD CONSTRAINT usuarios_papel_valido CHECK (papel IN ('cliente', 'admin'));
  END IF;
END $$;

UPDATE bora_mei_core.usuarios
   SET papel = 'admin', updated_at = NOW()
 WHERE id IN (11, 12)
   AND lower(email) IN ('lucasandrade16.2006@gmail.com', 'yuri.matos@bmncontabilidade.com');
