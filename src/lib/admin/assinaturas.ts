import { query } from '@/lib/db';
import { exigirAdmin } from '@/lib/dal';

// ─────────────────────────────────────────────────────────────
// Consultas da tela /admin/assinaturas. Toda função começa com exigirAdmin().
//
// Fontes (migração de assinaturas, fase 2): a assinatura viva de cada cliente vem
// da view v_assinatura_cliente (assinaturas + planos + último pagamento em
// cobrancas; de usuarios só nome/e-mail/conta interna) e as cobranças vêm de
// cobrancas (histórico único de cartão e Pix). "Hoje" é sempre a data de Brasília.
// ─────────────────────────────────────────────────────────────

const HOJE = `(NOW() AT TIME ZONE 'America/Sao_Paulo')::date`;

export type FormaPagamento = 'cartao' | 'pix_automatico' | 'pix';
export type SituacaoAssinatura =
  | 'suspensa'
  | 'aguardando'
  | 'pendente'
  | 'atrasada'
  | 'teste'
  | 'vence_em_breve'
  | 'em_dia';

export interface Assinante {
  id: number;
  nome: string;
  /** status da assinatura: trial, ativa, inadimplente ou null (1º pagamento ainda não caiu) */
  status: string | null;
  /** situação base da view: suspensa, aguardando, pendente, teste, ativa */
  situacaoBase: string;
  plano: string | null;
  valorCentavos: number | null;
  /** null = ainda sem forma de pagamento (ex.: pré-cadastro em teste grátis) */
  forma: FormaPagamento | null;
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
  /** Última cobrança que falhou ("DD/MM/YYYY": cartão recusado ou Pix Automático não debitado) e o motivo; nulo se houve pagamento depois. */
  ultimaFalha: string | null;
  motivoFalha: string | null;
  /** Fim do teste grátis ("YYYY-MM-DD") e quantos dias faltam (negativo = já terminou). */
  testeAte: string | null;
  diasTesteRestantes: number | null;
  situacao: SituacaoAssinatura;
}

type AssinanteRow = Omit<Assinante, 'situacao'>;

function situacaoDe(a: AssinanteRow): SituacaoAssinatura {
  if (a.situacaoBase === 'suspensa') return 'suspensa';
  if (a.situacaoBase === 'aguardando') return 'aguardando';
  if (a.situacaoBase === 'pendente') return 'pendente';
  if (a.diasParaVencer !== null && a.diasParaVencer < 0) return 'atrasada';
  if (a.situacaoBase === 'teste') return 'teste';
  if (a.diasParaVencer !== null && a.diasParaVencer <= 7) return 'vence_em_breve';
  return 'em_dia';
}

/** Todos com plano (assinantes e testes), do vencimento mais próximo para o mais distante. */
export async function listarAssinantes(): Promise<Assinante[]> {
  await exigirAdmin();

  const linhas = await query<AssinanteRow>(
    `SELECT
       v.usuario_id AS id, v.nome, v.status, v.situacao AS "situacaoBase",
       v.plano,
       v.valor_centavos AS "valorCentavos",
       v.forma,
       v.card_final AS "cartaoFinal",
       v.status_recorrencia AS "statusRecorrencia",
       v.proxima_cobranca AS "proximaCobranca",
       (v.proxima_cobranca - ${HOJE})::int AS "diasParaVencer",
       v.tentativas::int AS tentativas,
       to_char(v.ultimo_pagamento AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY') AS "ultimoPagamento",
       (SELECT c.vencimento FROM bora_mei_core.cobrancas c
         WHERE c.assinatura_id = v.assinatura_id AND c.origem = 'debito_automatico' AND c.status = 'pendente'
         ORDER BY c.vencimento DESC LIMIT 1) AS "debitoAgendado",
       EXISTS (SELECT 1 FROM bora_mei_core.cobrancas c
                WHERE c.assinatura_id = v.assinatura_id AND c.metodo = 'pix' AND c.origem IN ('checkout', 'renovacao')
                  AND c.status = 'pendente' AND c.created_at > NOW() - INTERVAL '48 hours') AS "pixEmAberto",
       v.conta_interna AS "contaInterna",
       -- falha só conta enquanto não houve pagamento depois dela (ex.: Pix Automático não debitado e pago depois pelo QR)
       CASE WHEN v.ultima_falha_cobranca IS NOT NULL
             AND (v.ultimo_pagamento IS NULL OR v.ultimo_pagamento < v.ultima_falha_cobranca)
            THEN to_char(v.ultima_falha_cobranca, 'DD/MM/YYYY') END AS "ultimaFalha",
       CASE WHEN v.ultima_falha_cobranca IS NOT NULL
             AND (v.ultimo_pagamento IS NULL OR v.ultimo_pagamento < v.ultima_falha_cobranca)
            THEN v.motivo_falha END AS "motivoFalha",
       to_char(v.trial_ate AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD') AS "testeAte",
       ((v.trial_ate AT TIME ZONE 'America/Sao_Paulo')::date - ${HOJE})::int AS "diasTesteRestantes"
     FROM bora_mei_core.v_assinatura_cliente v
     WHERE COALESCE(v.status, '') <> 'cancelada'
     ORDER BY v.proxima_cobranca ASC NULLS LAST, v.usuario_id DESC`
  );

  return linhas.map((a) => ({ ...a, situacao: situacaoDe(a) }));
}

export interface ResumoCobrancas {
  pagantes: number;
  emTeste: number;
  /** Receita mensal contratada: soma dos planos de quem está ativo. */
  mrrCentavos: number;
  /** Tudo sai de cobrancas (histórico único de cartão e Pix, gravado pelos fluxos do n8n). */
  recebidoPixMesCentavos: number;
  pagamentosPixMes: number;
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
       SELECT * FROM bora_mei_core.v_assinatura_cliente WHERE NOT conta_interna
     ),
     do_mes AS (
       SELECT c.metodo, c.status, c.valor_centavos FROM bora_mei_core.cobrancas c
         JOIN bora_mei_core.assinaturas a ON a.id = c.assinatura_id
         JOIN bora_mei_core.usuarios u ON u.id = a.usuario_id AND NOT u.conta_interna, mes
        WHERE (COALESCE(c.paga_em, c.created_at) AT TIME ZONE 'America/Sao_Paulo') >= mes.inicio
     )
     SELECT
       (SELECT count(*)::int FROM clientes WHERE status = 'ativa') AS pagantes,
       (SELECT count(*)::int FROM clientes WHERE status = 'trial') AS "emTeste",
       (SELECT COALESCE(sum(valor_centavos), 0)::int FROM clientes WHERE status = 'ativa') AS "mrrCentavos",
       (SELECT COALESCE(sum(valor_centavos), 0)::int FROM do_mes WHERE metodo = 'pix' AND status = 'paga') AS "recebidoPixMesCentavos",
       (SELECT count(*)::int FROM do_mes WHERE metodo = 'pix' AND status = 'paga') AS "pagamentosPixMes",
       (SELECT COALESCE(sum(valor_centavos), 0)::int FROM do_mes WHERE metodo = 'cartao' AND status = 'paga') AS "recebidoCartaoMesCentavos",
       (SELECT count(*)::int FROM do_mes WHERE metodo = 'cartao' AND status = 'paga') AS "pagamentosCartaoMes",
       (SELECT count(*)::int FROM do_mes WHERE metodo = 'cartao' AND status = 'falhou') AS "recusasCartaoMes"`
  );

  return linha;
}

export interface MovimentoMes {
  /** 1ª mensalidade paga neste mês (cliente novo ou que saiu do teste e pagou). */
  novosPagantes: number;
  /** Mensalidades pagas no mês por quem já era assinante (cartão e Pix, fora a 1ª mensalidade do checkout). */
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
       SELECT * FROM bora_mei_core.v_assinatura_cliente WHERE NOT conta_interna
     )
     SELECT
       (SELECT count(*)::int FROM clientes v, mes WHERE v.assinatura_ativada_em >= mes.inicio) AS "novosPagantes",
       (SELECT count(*)::int FROM bora_mei_core.cobrancas c
          JOIN clientes v ON v.assinatura_id = c.assinatura_id, mes
         WHERE c.status = 'paga' AND COALESCE(c.origem, '') <> 'checkout'
           AND (c.paga_em AT TIME ZONE 'America/Sao_Paulo') >= mes.inicio
           AND (v.assinatura_ativada_em IS NULL OR v.assinatura_ativada_em < mes.inicio)) AS "renovacoesPagas",
       (SELECT count(*)::int FROM clientes v, mes
         WHERE (v.trial_ate AT TIME ZONE 'America/Sao_Paulo') >= mes.inicio
           AND (v.trial_ate AT TIME ZONE 'America/Sao_Paulo') < mes.agora) AS "testesTerminados",
       (SELECT count(*)::int FROM clientes v, mes
         WHERE (v.trial_ate AT TIME ZONE 'America/Sao_Paulo') >= mes.inicio
           AND (v.trial_ate AT TIME ZONE 'America/Sao_Paulo') < mes.agora
           AND COALESCE(v.status, '') <> 'ativa') AS "testesSemPagar",
       (SELECT count(*)::int FROM clientes WHERE situacao = 'suspensa') AS "suspensosAgora",
       (SELECT count(*)::int FROM clientes WHERE situacao = 'aguardando') AS "aguardandoAgora",
       (SELECT count(*)::int FROM bora_mei_core.assinaturas a
          JOIN bora_mei_core.usuarios u ON u.id = a.usuario_id AND NOT u.conta_interna, mes
         WHERE (a.cancelada_em AT TIME ZONE 'America/Sao_Paulo') >= mes.inicio
           AND COALESCE(a.motivo_cancelamento, '') NOT ILIKE 'Substitu%'
           AND COALESCE(a.status_assinatura, '') <> 'substituida') AS "canceladasMes"`
  );

  return linha;
}

export type OrigemCobranca = 'checkout' | 'renovacao' | 'debito_automatico';

export interface Cobranca {
  id: number;
  usuarioId: number;
  nome: string | null;
  contaInterna: boolean;
  metodo: 'cartao' | 'pix';
  /** de onde veio a cobrança (null nas de cartão gravadas antes da migration 0013) */
  origem: OrigemCobranca | null;
  valorCentavos: number;
  /** paga, falhou, pendente (Pix em aberto, débito agendado ou cartão em análise) ou estornada */
  status: string;
  motivoFalha: string | null;
  /** "YYYY-MM-DD" — a mensalidade que estava sendo cobrada */
  vencimento: string | null;
  pagaEm: string | null;
  criadaEm: string;
}

/**
 * Histórico único de cobranças (cartão e Pix) dos últimos `dias` dias, pela criação ou pelo
 * vencimento. Cartão: gravado pelo n8n a cada tentativa no PagBank desde 07/12/2026. Pix: gravado
 * direto pelos fluxos da Efí desde 14/12/2026 (antes, espelhado de cobrancas_pix, migrations 0013/0020).
 */
export async function listarCobrancas(dias = 60): Promise<Cobranca[]> {
  await exigirAdmin();

  return query<Cobranca>(
    `SELECT c.id, a.usuario_id AS "usuarioId", u.nome, COALESCE(u.conta_interna, false) AS "contaInterna",
            c.metodo, c.origem, c.valor_centavos AS "valorCentavos", c.status,
            c.motivo_falha AS "motivoFalha", c.vencimento,
            to_char(c.paga_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') AS "pagaEm",
            to_char(c.created_at AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') AS "criadaEm"
       FROM bora_mei_core.cobrancas c
       JOIN bora_mei_core.assinaturas a ON a.id = c.assinatura_id
       LEFT JOIN bora_mei_core.usuarios u ON u.id = a.usuario_id
      WHERE c.created_at >= NOW() - make_interval(days => $1::int)
         OR c.vencimento >= ${HOJE} - $1::int
      ORDER BY COALESCE(c.paga_em, c.created_at) DESC, c.id DESC`,
    [dias]
  );
}
