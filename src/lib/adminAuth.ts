import { query } from "./db";

/**
 * Acesso às telas de /admin: papel 'admin' gravado no banco (usuarios.papel, migration 0022).
 * Ninguém vira admin pelo site: a coluna só é alterada direto no banco. A consulta roda a cada
 * acesso, então tirar o papel de alguém vale na hora (não depende de novo login nem de deploy).
 */

interface PapelRow {
  papel: string;
}

/** getUsuarioLogado() só devolve o usuarioId (vem do JWT) — o papel precisa de uma consulta à parte. */
export async function isAdmin(usuarioId: number): Promise<boolean> {
  const linhas = await query<PapelRow>(
    `SELECT papel FROM bora_mei_core.usuarios WHERE id = $1`,
    [usuarioId]
  );
  return linhas[0]?.papel === "admin";
}
