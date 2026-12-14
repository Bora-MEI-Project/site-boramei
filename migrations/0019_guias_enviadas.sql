-- 0019_guias_enviadas.sql
--
-- Registro das guias do MEI (DAS) entregues pelo fluxo "Aviso Mensal da Guia".
-- O envio principal (dia 12) grava aqui cada cliente que recebeu; a nova tentativa do dia
-- seguinte (dia 13) manda só para quem não tem registro do período (ex.: Receita fora do ar,
-- como em 10/12/2026). O lembrete do dia 18 também fica registrado.
CREATE TABLE IF NOT EXISTS bora_mei_core.guias_enviadas (
  usuario_id  INTEGER NOT NULL REFERENCES bora_mei_core.usuarios(id) ON DELETE CASCADE,
  periodo     TEXT NOT NULL,          -- competência AAAAMM
  tipo        TEXT NOT NULL CHECK (tipo IN ('envio', 'lembrete')),
  enviada_em  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (usuario_id, periodo, tipo)
);
