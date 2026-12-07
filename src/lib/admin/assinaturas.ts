import { query } from '@/lib/db';
import { exigirAdmin } from '@/lib/dal';

// ─────────────────────────────────────────────────────────────
// Consultas da tela /admin/assinaturas. Toda função começa com exigirAdmin().
//
// Fontes: usuarios (situação, plano, cartão, recorrência Pix e próxima cobrança,
// mantidos pelo checkout e pelos fluxos do n8n) e cobrancas_pix (cada Pix gerado
// na Efí: 'cob' = 1ª mensalidade no checkout, 'cobr' = débito do Pix Automático,
// 'renv' = Pix de renovação). "Hoje" é sempre a data de Brasília.
// ─────────────────────────────────────────────────────────────

const HOJE = `(NOW() AT TIME ZONE 'America/Sao_Paulo')::date`;

export type FormaPagamento = 'cartao' | 'pix_automatico' | 'pix';
export type SituacaoAssinatura = 'suspensa' | 'aguardando' | 'atrasada' | 'teste' | 'vence_em_breve' | 'em_dia';

export interface Assinante {
  id: number;
  nome: string;
  status: string;
  plano: string | null;
  valorCentavos: number | null;
  forma: FormaPagamento;
  cartaoFinal: string | null;
  /** status da recorrência Pix na Efí, como o banco sabe (APROVADA, CANCELADA, pendente…) */
  statusRecorrencia: string | null;
  /** "YYYY-MM-DD" */
  proximaCobranca: string | null;
  diasParaVencer: number | null;
  tentativas: number;
  ultimoPagamento: string | null;
  /** "YYYY-MM-DD" do débito automático já agendado na Efí, se houver */
  debitoAgendado: string | null;
  pixEmAberto: boolean;
  /** Conta da equipe ou de teste: aparece na lista, mas não entra em números nem pendências. */
  contaInterna: boolean;
  /** Última recusa de cobrança no cartão ("DD/MM/YYYY") e o motivo que o PagBank deu. */
  ultimaFalha: string | null;
  motivoFalha: string | null;
  /** Fim do teste grátis ("YYYY-MM-DD") e quantos dias faltam (negativo = já terminou). */
  testeAte: string | null;
  diasTesteRestantes: number | null;
  situacao: SituacaoAssinatura;
}

type AssinanteRow = Omit<Assinante, 'situacao'>;

function situacaoDe(a: AssinanteRow): SituacaoAssinatura {
  if (a.status === 'suspenso') return 'suspensa';
  if (a.status === 'aguardando_pagamento') return 'aguardando';
  if (a.diasParaVencer !== null && a.diasParaVencer < 0) return 'atrasada';
  if (a.status === 'trial') return 'teste';
  if (a.diasParaVencer !== null && a.diasParaVencer <= 7) return 'vence_em_breve';
  return 'em_dia';
}

/** Todos com plano (assinantes e testes), do vencimento mais próximo para o mais distante. */
export async function listarAssinantes(): Promise<Assinante[]> {
  await exigirAdmin();

  const linhas = await query<AssinanteRow>(
    `SELECT
       u.id, u.nome, u.status,
       u.plano_ativo AS plano,
       u.valor_plano AS "valorCentavos",
       CASE
         WHEN u.card_id IS NOT NULL THEN 'cartao'
         WHEN u.status_assinatura = 'APROVADA' AND u.efi_id_rec IS NOT NULL THEN 'pix_automatico'
         ELSE 'pix'
       END AS forma,
       u.card_final AS "cartaoFinal",
       CASE WHEN u.efi_id_rec IS NOT NULL THEN u.status_assinatura END AS "statusRecorrencia",
       u.data_proxima_cobranca AS "proximaCobranca",
       (u.data_proxima_cobranca - ${HOJE})::int AS "diasParaVencer",
       COALESCE(u.tentativas, 0)::int AS tentativas,
       to_char(u.ultimo_pagamento, 'DD/MM/YYYY') AS "ultimoPagamento",
       (SELECT c.vencimento FROM bora_mei_core.cobrancas_pix c
         WHERE c.usuario_id = u.id AND c.tipo = 'cobr' AND c.status NOT IN ('CONCLUIDA', 'NAO_PAGA')
         ORDER BY c.vencimento DESC LIMIT 1) AS "debitoAgendado",
       EXISTS (SELECT 1 FROM bora_mei_core.cobrancas_pix c
                WHERE c.usuario_id = u.id AND c.tipo IN ('renv', 'cob') AND c.status = 'ATIVA'
                  AND c.created_at > NOW() - INTERVAL '48 hours') AS "pixEmAberto",
       u.conta_interna AS "contaInterna",
       to_char(u.ultima_falha_cobranca, 'DD/MM/YYYY') AS "ultimaFalha",
       u.motivo_falha AS "motivoFalha",
       to_char(u.trial_expira_em, 'YYYY-MM-DD') AS "testeAte",
       (u.trial_expira_em::date - ${HOJE})::int AS "diasTesteRestantes"
     FROM bora_mei_core.usuarios u
     WHERE u.plano_ativo IS NOT NULL
       AND u.status IN ('ativo', 'trial', 'aguardando_pagamento', 'suspenso', 'pendente')
     ORDER BY u.data_proxima_cobranca ASC NULLS LAST, u.id DESC`
  );

  return linhas.map((a) => ({ ...a, situacao: situacaoDe(a) }));
}

export interface ResumoCobrancas {
  pagantes: number;
  emTeste: number;
  /** Receita mensal contratada: soma dos planos de quem está ativo. */
  mrrCentavos: number;
  recebidoPixMesCentavos: number;
  pagamentosPixMes: number;
  /** Cobranças de cartão pagas no mês (tabela cobrancas, gravada pelo n8n a cada cobrança no PagBank). */
  recebidoCartaoMesCentavos: number;
  pagamentosCartaoMes: number;
  /** Cobranças de cartão recusadas no mês. */
  recusasCartaoMes: number;
}

export async function obterResumoCobrancas(): Promise<ResumoCobrancas> {
  await exigirAdmin();

  // Contas internas (equipe/testes) ficam fora de todos os números.
  const [linha] = await query<ResumoCobrancas>(
    `WITH mes AS (
       SELECT date_trunc('month', NOW() AT TIME ZONE 'America/Sao_Paulo') AS inicio
     ),
     clientes AS (
       SELECT * FROM bora_mei_core.usuarios WHERE NOT conta_interna
     ),
     pix_pagos AS (
       SELECT c.valor FROM bora_mei_core.cobrancas_pix c
         JOIN clientes u ON u.id = c.usuario_id, mes
        WHERE c.status = 'CONCLUIDA' AND (c.pago_em AT TIME ZONE 'America/Sao_Paulo') >= mes.inicio
     ),
     cartao_mes AS (
       SELECT c.status, c.valor_centavos FROM bora_mei_core.cobrancas c
         JOIN bora_mei_core.assinaturas a ON a.id = c.assinatura_id
         JOIN clientes u ON u.id = a.usuario_id, mes
        WHERE c.metodo = 'cartao'
          AND (COALESCE(c.paga_em, c.created_at) AT TIME ZONE 'America/Sao_Paulo') >= mes.inicio
     )
     SELECT
       (SELECT count(*)::int FROM clientes WHERE status = 'ativo' AND plano_ativo IS NOT NULL) AS pagantes,
       (SELECT count(*)::int FROM clientes WHERE status = 'trial' AND plano_ativo IS NOT NULL) AS "emTeste",
       (SELECT COALESCE(sum(valor_plano), 0)::int FROM clientes WHERE status = 'ativo') AS "mrrCentavos",
       (SELECT COALESCE(round(sum(valor) * 100), 0)::int FROM pix_pagos) AS "recebidoPixMesCentavos",
       (SELECT count(*)::int FROM pix_pagos) AS "pagamentosPixMes",
       (SELECT COALESCE(sum(valor_centavos), 0)::int FROM cartao_mes WHERE status = 'paga') AS "recebidoCartaoMesCentavos",
       (SELECT count(*)::int FROM cartao_mes WHERE status = 'paga') AS "pagamentosCartaoMes",
       (SELECT count(*)::int FROM cartao_mes WHERE status = 'falhou') AS "recusasCartaoMes"`
  );

  return linha;
}

export interface MovimentoMes {
  /** 1ª mensalidade paga neste mês (cliente novo ou que saiu do teste e pagou). */
  novosPagantes: number;
  /** Mensalidades pagas no mês por quem já era assinante (Pix confirmados + cartão pelo último pagamento). */
  renovacoesPagas: number;
  /** Testes grátis que terminaram neste mês… */
  testesTerminados: number;
  /** …e desses, quantos continuam sem pagar. */
  testesSemPagar: number;
  suspensosAgora: number;
  aguardandoAgora: number;
  /** Assinaturas canceladas no mês (sem contar as trocadas por outra forma de pagamento). */
  canceladasMes: number;
}

/**
 * Movimento do mês corrente. Não existe um registro de eventos com data (quando alguém foi
 * suspenso, reativou…), então os números saem do que o banco guarda: data da 1ª ativação,
 * pagamentos confirmados, fim do teste e cancelamentos da tabela assinaturas.
 */
export async function obterMovimentoMes(): Promise<MovimentoMes> {
  await exigirAdmin();

  const [linha] = await query<MovimentoMes>(
    `WITH mes AS (
       SELECT date_trunc('month', NOW() AT TIME ZONE 'America/Sao_Paulo') AS inicio,
              NOW() AT TIME ZONE 'America/Sao_Paulo' AS agora
     ),
     clientes AS (
       SELECT * FROM bora_mei_core.usuarios WHERE NOT conta_interna AND plano_ativo IS NOT NULL
     )
     SELECT
       (SELECT count(*)::int FROM clientes u, mes WHERE u.assinatura_ativada_em >= mes.inicio) AS "novosPagantes",
       (SELECT count(*)::int FROM bora_mei_core.cobrancas_pix c JOIN clientes u ON u.id = c.usuario_id, mes
         WHERE c.status = 'CONCLUIDA' AND c.tipo IN ('cobr', 'renv')
           AND (c.pago_em AT TIME ZONE 'America/Sao_Paulo') >= mes.inicio)
       + (SELECT count(*)::int FROM bora_mei_core.cobrancas c
            JOIN bora_mei_core.assinaturas a ON a.id = c.assinatura_id
            JOIN clientes u ON u.id = a.usuario_id, mes
           WHERE c.metodo = 'cartao' AND c.status = 'paga'
             AND (c.paga_em AT TIME ZONE 'America/Sao_Paulo') >= mes.inicio
             AND (u.assinatura_ativada_em IS NULL OR u.assinatura_ativada_em < mes.inicio)) AS "renovacoesPagas",
       (SELECT count(*)::int FROM clientes u, mes
         WHERE u.trial_expira_em >= mes.inicio AND u.trial_expira_em < mes.agora) AS "testesTerminados",
       (SELECT count(*)::int FROM clientes u, mes
         WHERE u.trial_expira_em >= mes.inicio AND u.trial_expira_em < mes.agora
           AND u.status <> 'ativo') AS "testesSemPagar",
       (SELECT count(*)::int FROM clientes WHERE status = 'suspenso') AS "suspensosAgora",
       (SELECT count(*)::int FROM clientes WHERE status = 'aguardando_pagamento') AS "aguardandoAgora",
       (SELECT count(*)::int FROM bora_mei_core.assinaturas a JOIN clientes u ON u.id = a.usuario_id, mes
         WHERE (a.cancelada_em AT TIME ZONE 'America/Sao_Paulo') >= mes.inicio
           AND COALESCE(a.motivo_cancelamento, '') NOT ILIKE 'Substitu%'
           AND COALESCE(a.status_assinatura, '') <> 'substituida') AS "canceladasMes"`
  );

  return linha;
}

export type TipoCobrancaPix = 'cob' | 'cobr' | 'renv';

export interface CobrancaPix {
  id: number;
  usuarioId: number;
  nome: string | null;
  tipo: TipoCobrancaPix | string;
  valor: string;
  /** CONCLUIDA, ATIVA, CRIADA, NAO_PAGA… */
  status: string;
  /** "YYYY-MM-DD" */
  vencimento: string | null;
  pagoEm: string | null;
  criadaEm: string;
}

/** Pix gerados na Efí nos últimos `dias` dias (pelo vencimento ou pela criação). */
export async function listarCobrancasPix(dias = 60): Promise<CobrancaPix[]> {
  await exigirAdmin();

  return query<CobrancaPix>(
    `SELECT c.id, c.usuario_id AS "usuarioId", u.nome, c.tipo, c.valor::text AS valor, c.status,
            c.vencimento,
            to_char(c.pago_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') AS "pagoEm",
            to_char(c.created_at AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') AS "criadaEm"
       FROM bora_mei_core.cobrancas_pix c
       LEFT JOIN bora_mei_core.usuarios u ON u.id = c.usuario_id
      WHERE c.created_at >= NOW() - make_interval(days => $1::int)
         OR c.vencimento >= ${HOJE} - $1::int
      ORDER BY COALESCE(c.vencimento, c.created_at::date) DESC, c.id DESC`,
    [dias]
  );
}

export interface CobrancaCartao {
  id: number;
  usuarioId: number;
  nome: string | null;
  valorCentavos: number;
  /** paga, falhou, pendente (em análise antifraude) ou estornada */
  status: string;
  motivoFalha: string | null;
  /** "YYYY-MM-DD" — a data que estava sendo cobrada */
  vencimento: string | null;
  pagaEm: string | null;
  criadaEm: string;
}

/**
 * Cobranças no cartão (PagBank) dos últimos `dias` dias, da tabela cobrancas: o n8n grava uma
 * linha a cada tentativa (renovação mensal e cobrança imediata do checkout) desde 07/12/2026.
 */
export async function listarCobrancasCartao(dias = 60): Promise<CobrancaCartao[]> {
  await exigirAdmin();

  return query<CobrancaCartao>(
    `SELECT c.id, a.usuario_id AS "usuarioId", u.nome, c.valor_centavos AS "valorCentavos", c.status,
            c.motivo_falha AS "motivoFalha", c.vencimento,
            to_char(c.paga_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') AS "pagaEm",
            to_char(c.created_at AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') AS "criadaEm"
       FROM bora_mei_core.cobrancas c
       JOIN bora_mei_core.assinaturas a ON a.id = c.assinatura_id
       LEFT JOIN bora_mei_core.usuarios u ON u.id = a.usuario_id
      WHERE c.metodo = 'cartao' AND c.created_at >= NOW() - make_interval(days => $1::int)
      ORDER BY c.created_at DESC, c.id DESC`,
    [dias]
  );
}
