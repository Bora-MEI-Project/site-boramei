import { query } from './db';

/**
 * Assinatura do cliente logado, para a área do cliente (tela "Minha assinatura" e o bloqueio de
 * quem está com o acesso pausado). Lê a view v_assinatura_cliente (assinaturas = fonte de verdade).
 */

/** ativa | teste | pendente (1º pagamento) | aguardando (renovação não paga) | suspensa (acesso pausado) */
export type SituacaoCliente = 'ativa' | 'teste' | 'pendente' | 'aguardando' | 'suspensa';

export interface AssinaturaCliente {
  situacao: SituacaoCliente | null;
  planoCodigo: string | null;
  plano: string | null;
  valorCentavos: number | null;
  /** cartao | pix_automatico | pix | null */
  forma: string | null;
  cartaoFinal: string | null;
  /** "YYYY-MM-DD" */
  proximaCobranca: string | null;
  testeAte: string | null;
  ultimoPagamento: string | null;
}

export async function buscarAssinaturaCliente(usuarioId: number): Promise<AssinaturaCliente | null> {
  const linhas = await query<AssinaturaCliente>(
    `SELECT v.situacao, v.plano_codigo AS "planoCodigo", v.plano, v.valor_centavos AS "valorCentavos",
            v.forma, v.card_final AS "cartaoFinal",
            to_char(v.proxima_cobranca, 'YYYY-MM-DD') AS "proximaCobranca",
            to_char(v.trial_ate AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD') AS "testeAte",
            to_char(v.ultimo_pagamento AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD') AS "ultimoPagamento"
       FROM bora_mei_core.v_assinatura_cliente v
      WHERE v.usuario_id = $1
      LIMIT 1`,
    [usuarioId]
  );
  return linhas[0] ?? null;
}

/** Acesso pausado: só a tela de pagamento fica liberada na área do cliente. */
export function acessoPausado(a: AssinaturaCliente | null): boolean {
  return a?.situacao === 'suspensa';
}
