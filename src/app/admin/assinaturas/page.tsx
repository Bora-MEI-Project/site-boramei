import Link from "next/link";
import { CreditCard, AlertTriangle, ChevronRight } from "lucide-react";
import {
  listarAssinantes,
  listarCobrancas,
  listarDivergenciasAssinaturas,
  obterMovimentoMes,
  obterResumoCobrancas,
  type Assinante,
  type Cobranca,
  type FormaPagamento,
  type SituacaoAssinatura,
} from "@/lib/admin/assinaturas";
import { formatarCentavos, formatarDataIso } from "@/lib/admin/formatar";

// ─────────────────────────────────────────────────────────────
// /admin/assinaturas — quem paga como, quem vence, quem está atrasado e os
// Pix gerados na Efí. Server Component, lê o banco direto (src/lib/admin/assinaturas.ts).
// Filtros na URL (?forma=&situacao=), como em /admin/usuarios.
// ─────────────────────────────────────────────────────────────

type SearchParams = Promise<{ [chave: string]: string | string[] | undefined }>;

const primeiro = (v: string | string[] | undefined): string => (Array.isArray(v) ? v[0] : v) ?? "";

const FORMAS: Record<FormaPagamento, { rotulo: string; classe: string }> = {
  cartao: { rotulo: "Cartão", classe: "bg-sky-50 text-sky-700" },
  pix_automatico: { rotulo: "Pix Automático", classe: "bg-brand-green/10 text-[#00814e]" },
  pix: { rotulo: "Pix sem automático", classe: "bg-amber-50 text-amber-700" },
};

const SITUACOES: Record<SituacaoAssinatura, { rotulo: string; classe: string }> = {
  suspensa: { rotulo: "Suspensa", classe: "bg-red-50 text-red-600" },
  aguardando: { rotulo: "Aguardando pagamento", classe: "bg-red-50 text-red-600" },
  pendente: { rotulo: "1º pagamento pendente", classe: "bg-amber-50 text-amber-700" },
  atrasada: { rotulo: "Vencida", classe: "bg-red-50 text-red-600" },
  teste: { rotulo: "Teste grátis", classe: "bg-purple-50 text-brand-purple" },
  vence_em_breve: { rotulo: "Vence em breve", classe: "bg-amber-50 text-amber-700" },
  em_dia: { rotulo: "Em dia", classe: "bg-gray-100 text-gray-600" },
};

const ORIGENS: Record<string, string> = {
  checkout: "1ª mensalidade (checkout)",
  renovacao: "Renovação mensal",
  debito_automatico: "Débito do Pix Automático",
};

/** Rótulo do status no histórico único (cobrancas); "pendente" muda de sentido conforme a cobrança. */
function statusCobranca(c: Cobranca): { rotulo: string; classe: string } {
  switch (c.status) {
    case "paga":
      return { rotulo: "Paga", classe: "bg-brand-green/10 text-[#00814e]" };
    case "falhou":
      return { rotulo: c.metodo === "cartao" ? "Recusada" : "Não paga", classe: "bg-red-50 text-red-600" };
    case "estornada":
      return { rotulo: "Estornada", classe: "bg-gray-100 text-gray-600" };
    case "pendente":
      if (c.metodo === "cartao") return { rotulo: "Em análise", classe: "bg-amber-50 text-amber-700" };
      if (c.origem === "debito_automatico") return { rotulo: "Agendada", classe: "bg-sky-50 text-sky-700" };
      return { rotulo: "Em aberto", classe: "bg-amber-50 text-amber-700" };
    default:
      return { rotulo: c.status, classe: "bg-gray-100 text-gray-600" };
  }
}

function Selo({ rotulo, classe }: { rotulo: string; classe: string }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${classe}`}>
      {rotulo}
    </span>
  );
}

/** Precisa de alguém olhar: atrasado/suspenso, ou vence em 7 dias pagando por Pix sem débito automático. */
function precisaAtencao(a: Assinante): boolean {
  if (a.contaInterna) return false;
  if (["suspensa", "aguardando", "atrasada"].includes(a.situacao)) return true;
  return a.forma === "pix" && a.status === "ativa" && a.diasParaVencer !== null && a.diasParaVencer <= 7;
}

/** Teste grátis que termina nos próximos 7 dias (ou já terminou e ainda está como teste). */
function testeTerminando(a: Assinante): boolean {
  return !a.contaInterna && a.status === "trial" && a.diasTesteRestantes !== null && a.diasTesteRestantes <= 7;
}

/** Em teste sem cartão e sem Pix Automático: no fim do teste vai receber um Pix para pagar na mão. */
const semFormaDePagamento = (a: Assinante): boolean => a.forma === null || (a.forma === "pix" && !a.statusRecorrencia);

const SEM_FORMA = { rotulo: "Sem forma de pagamento", classe: "bg-gray-100 text-gray-500" };

function fimDoTeste(a: Assinante): string {
  if (!a.testeAte || a.diasTesteRestantes === null) return "sem data";
  const d = a.diasTesteRestantes;
  const data = formatarDataIso(a.testeAte);
  if (d < 0) return `terminou ${data} (há ${-d} dia${d === -1 ? "" : "s"})`;
  if (d === 0) return `termina hoje`;
  return `termina ${data} (em ${d} dia${d === 1 ? "" : "s"})`;
}

function quando(a: Assinante): string {
  if (!a.proximaCobranca) return "sem data";
  const d = a.diasParaVencer ?? 0;
  const data = formatarDataIso(a.proximaCobranca);
  if (d < 0) return `${data} (há ${-d} dia${d === -1 ? "" : "s"})`;
  if (d === 0) return `${data} (hoje)`;
  return `${data} (em ${d} dia${d === 1 ? "" : "s"})`;
}

export default async function AdminAssinaturasPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const filtroForma = primeiro(params.forma);
  const filtroSituacao = primeiro(params.situacao);

  const [resumo, movimento, assinantes, cobrancas, divergencias] = await Promise.all([
    obterResumoCobrancas(),
    obterMovimentoMes(),
    listarAssinantes(),
    listarCobrancas(60),
    listarDivergenciasAssinaturas(),
  ]);

  const atencao = assinantes.filter(precisaAtencao);
  const testes = assinantes
    .filter(testeTerminando)
    .sort((a, b) => (a.diasTesteRestantes ?? 0) - (b.diasTesteRestantes ?? 0));
  const proximos7 = assinantes.filter(
    (a) =>
      !a.contaInterna &&
      a.status !== "trial" &&
      a.diasParaVencer !== null &&
      a.diasParaVencer >= 0 &&
      a.diasParaVencer <= 7 &&
      !precisaAtencao(a)
  );
  const nomeMes = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "America/Sao_Paulo" }).format(new Date());
  const filtrados = assinantes.filter(
    (a) => (!filtroForma || a.forma === filtroForma) && (!filtroSituacao || a.situacao === filtroSituacao)
  );

  const kpis = [
    { label: "Assinantes pagantes", valor: String(resumo.pagantes), detalhe: `${resumo.emTeste} em teste grátis` },
    { label: "Receita mensal (planos ativos)", valor: formatarCentavos(resumo.mrrCentavos) ?? "—", detalhe: "soma dos planos de quem está ativo" },
    {
      label: "Recebido no mês por Pix",
      valor: formatarCentavos(resumo.recebidoPixMesCentavos) ?? "—",
      detalhe: `${resumo.pagamentosPixMes} pagamento${resumo.pagamentosPixMes === 1 ? "" : "s"} confirmados pela Efí`,
    },
    {
      label: "Recebido no mês no cartão",
      valor: formatarCentavos(resumo.recebidoCartaoMesCentavos) ?? "—",
      detalhe: `${resumo.pagamentosCartaoMes} pagamento${resumo.pagamentosCartaoMes === 1 ? "" : "s"}${
        resumo.recusasCartaoMes > 0 ? ` · ${resumo.recusasCartaoMes} recusa${resumo.recusasCartaoMes === 1 ? "" : "s"}` : ""
      }`,
    },
  ];

  const hrefFiltro = (chave: "forma" | "situacao", valor: string): string => {
    const qs = new URLSearchParams();
    const forma = chave === "forma" ? valor : filtroForma;
    const situacao = chave === "situacao" ? valor : filtroSituacao;
    if (forma) qs.set("forma", forma);
    if (situacao) qs.set("situacao", situacao);
    const s = qs.toString();
    return `/admin/assinaturas${s ? `?${s}` : ""}`;
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pb-8 pt-20 sm:px-6 sm:pb-10 md:pt-10">
      <header className="mb-8 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-purple">
          <CreditCard className="h-6 w-6 text-white" strokeWidth={2.2} />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight">Assinaturas e cobranças</h1>
          <p className="text-sm text-gray-500">Quem paga como, quem vence e os Pix gerados na Efí</p>
        </div>
      </header>

      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-gray-500">{k.label}</p>
            <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums">{k.valor}</p>
            <p className="mt-1 text-xs text-gray-400">{k.detalhe}</p>
          </div>
        ))}
      </section>

      <Secao
        titulo={`Movimento de ${nomeMes}`}
        descricao="Sem contar contas internas. Suspensos e aguardando são a situação de agora; o resto é do mês corrente."
      >
        <div className="grid grid-cols-2 gap-3 px-5 pb-5 sm:grid-cols-3 lg:grid-cols-6">
          <Numero rotulo="Novos pagantes" valor={movimento.novosPagantes} dica="1ª mensalidade paga no mês" />
          <Numero rotulo="Renovações pagas" valor={movimento.renovacoesPagas} dica="Pix confirmados + cartão" />
          <Numero
            rotulo="Testes terminados"
            valor={movimento.testesTerminados}
            dica={`${movimento.testesSemPagar} ainda sem pagar`}
            alerta={movimento.testesSemPagar > 0}
          />
          <Numero rotulo="Aguardando pagamento" valor={movimento.aguardandoAgora} alerta={movimento.aguardandoAgora > 0} />
          <Numero rotulo="Suspensos" valor={movimento.suspensosAgora} alerta={movimento.suspensosAgora > 0} />
          <Numero rotulo="Cancelados no mês" valor={movimento.canceladasMes} alerta={movimento.canceladasMes > 0} />
        </div>
      </Secao>

      <Secao
        titulo="Precisa de atenção"
        descricao="Vencidos, aguardando pagamento, suspensos e quem vence em até 7 dias pagando Pix sem débito automático."
        icone={atencao.length > 0}
      >
        {atencao.length === 0 ? (
          <Vazio texto="Nada pendente agora. 🎉" />
        ) : (
          <ListaAssinantes itens={atencao} />
        )}
      </Secao>

      <Secao
        titulo="Testes grátis terminando"
        descricao="Terminam nos próximos 7 dias (ou já terminaram e continuam em teste). Sem cartão e sem Pix Automático, o cliente recebe um Pix para pagar no fim do teste."
      >
        {testes.length === 0 ? (
          <Vazio texto="Nenhum teste terminando nos próximos 7 dias." />
        ) : (
          <ul className="divide-y divide-gray-100 border-t border-gray-100">
            {testes.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/admin/usuarios/${a.id}`}
                  className="flex cursor-pointer items-center gap-3 px-5 py-3 transition hover:bg-gray-50 active:scale-[0.99]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{a.nome}</p>
                    <p className="truncate text-xs text-gray-500">
                      {a.plano ?? "Sem plano"} · {formatarCentavos(a.valorCentavos) ?? "—"}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {semFormaDePagamento(a) ? (
                        <Selo rotulo="Sem forma de pagamento" classe="bg-red-50 text-red-600" />
                      ) : (
                        <Selo {...(a.forma ? FORMAS[a.forma] : SEM_FORMA)} />
                      )}
                    </div>
                  </div>
                  <p
                    className={`shrink-0 text-right text-xs font-medium ${
                      (a.diasTesteRestantes ?? 0) < 0 ? "text-red-600" : "text-[#111827]"
                    }`}
                  >
                    {fimDoTeste(a)}
                  </p>
                  <ChevronRight className="h-4 w-4 shrink-0 text-gray-300" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao titulo="Próximas cobranças" descricao="Assinantes que vencem nos próximos 7 dias (sem pendência).">
        {proximos7.length === 0 ? <Vazio texto="Nenhuma cobrança nos próximos 7 dias." /> : <ListaAssinantes itens={proximos7} />}
      </Secao>

      <Secao titulo="Todos com plano" descricao={`${filtrados.length} de ${assinantes.length}`}>
        <div className="flex flex-wrap gap-2 px-5 pb-3">
          <Filtro href={hrefFiltro("forma", "")} ativo={!filtroForma} rotulo="Todas as formas" />
          {(Object.keys(FORMAS) as FormaPagamento[]).map((f) => (
            <Filtro key={f} href={hrefFiltro("forma", f)} ativo={filtroForma === f} rotulo={FORMAS[f].rotulo} />
          ))}
        </div>
        <div className="flex flex-wrap gap-2 px-5 pb-3">
          <Filtro href={hrefFiltro("situacao", "")} ativo={!filtroSituacao} rotulo="Todas as situações" />
          {(Object.keys(SITUACOES) as SituacaoAssinatura[]).map((s) => (
            <Filtro key={s} href={hrefFiltro("situacao", s)} ativo={filtroSituacao === s} rotulo={SITUACOES[s].rotulo} />
          ))}
        </div>
        {filtrados.length === 0 ? <Vazio texto="Ninguém com esse filtro." /> : <ListaAssinantes itens={filtrados} />}
      </Secao>

      <Secao
        titulo="Cobranças"
        descricao="Cartão e Pix dos últimos 60 dias, num histórico só. Cartão registrado a partir de 07/12/2026 (cada tentativa no PagBank); Pix com todo o histórico da Efí."
      >
        {cobrancas.length === 0 ? <Vazio texto="Nenhuma cobrança no período." /> : <ListaCobrancas itens={cobrancas} />}
      </Secao>

      <Secao
        titulo="Conferência usuarios × assinaturas"
        descricao="Migração para a tabela assinaturas (fase 2): onde o que os fluxos gravam em usuarios não bate com a assinatura viva do cliente. Vazia = as duas tabelas estão iguais."
        icone={divergencias.length > 0}
      >
        {divergencias.length === 0 ? (
          <Vazio texto="Nenhuma divergência. ✅" />
        ) : (
          <ul className="divide-y divide-gray-100 border-t border-gray-100">
            {divergencias.map((d) => (
              <li key={`${d.usuarioId}-${d.campo}`}>
                <Link
                  href={`/admin/usuarios/${d.usuarioId}`}
                  className="flex cursor-pointer items-center gap-3 px-5 py-3 transition hover:bg-gray-50 active:scale-[0.99]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {d.nome ?? `Usuário #${d.usuarioId}`}
                      {d.contaInterna && <span className="ml-2 text-xs font-normal text-gray-400">(conta interna)</span>}
                    </p>
                    <p className="truncate text-xs text-gray-500">{d.campo}</p>
                  </div>
                  <div className="shrink-0 text-right text-xs">
                    <p>
                      <span className="text-gray-400">usuarios:</span> <span className="font-medium">{d.emUsuarios ?? "—"}</span>
                    </p>
                    <p>
                      <span className="text-gray-400">assinaturas:</span> <span className="font-medium">{d.emAssinaturas ?? "—"}</span>
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-gray-300" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Secao>
    </div>
  );
}

function Secao({
  titulo,
  descricao,
  icone,
  children,
}: {
  titulo: string;
  descricao: string;
  icone?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-6 rounded-2xl border border-gray-200 bg-white shadow-sm">
      <div className="px-5 pb-3 pt-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          {icone && <AlertTriangle className="h-4 w-4 text-red-500" />}
          {titulo}
        </h2>
        <p className="text-xs text-gray-500">{descricao}</p>
      </div>
      {children}
    </section>
  );
}

function Numero({ rotulo, valor, dica, alerta }: { rotulo: string; valor: number; dica?: string; alerta?: boolean }) {
  return (
    <div className="rounded-xl bg-gray-50 p-3">
      <p className="text-xs font-medium text-gray-500">{rotulo}</p>
      <p className={`mt-0.5 text-xl font-bold tabular-nums ${alerta ? "text-red-600" : "text-[#111827]"}`}>{valor}</p>
      {dica && <p className="mt-0.5 text-[11px] text-gray-400">{dica}</p>}
    </div>
  );
}

function Vazio({ texto }: { texto: string }) {
  return <p className="px-5 pb-5 text-sm italic text-gray-400">{texto}</p>;
}

function Filtro({ href, ativo, rotulo }: { href: string; ativo: boolean; rotulo: string }) {
  return (
    <Link
      href={href}
      className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition active:scale-95 ${
        ativo ? "bg-brand-purple text-white" : "border border-gray-200 text-gray-600 hover:border-brand-purple/40"
      }`}
    >
      {rotulo}
    </Link>
  );
}

function ListaAssinantes({ itens }: { itens: Assinante[] }) {
  return (
    <ul className="divide-y divide-gray-100 border-t border-gray-100">
      {itens.map((a) => (
        <li key={a.id}>
          <Link
            href={`/admin/usuarios/${a.id}`}
            className="flex cursor-pointer items-center gap-3 px-5 py-3 transition hover:bg-gray-50 active:scale-[0.99]"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{a.nome}</p>
              <p className="truncate text-xs text-gray-500">
                {a.plano ?? "Sem plano"} · {formatarCentavos(a.valorCentavos) ?? "—"}
                {a.forma === "cartao" && a.cartaoFinal ? ` · final ${a.cartaoFinal}` : ""}
                {a.forma === "pix" && a.statusRecorrencia ? ` · automático ${a.statusRecorrencia.toLowerCase()}` : ""}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <Selo {...SITUACOES[a.situacao]} />
                <Selo {...(a.forma ? FORMAS[a.forma] : SEM_FORMA)} />
                {a.tentativas > 0 && <Selo rotulo={`${a.tentativas} tentativa${a.tentativas === 1 ? "" : "s"}`} classe="bg-gray-100 text-gray-600" />}
                {a.pixEmAberto && <Selo rotulo="Pix em aberto" classe="bg-amber-50 text-amber-700" />}
                {a.contaInterna && <Selo rotulo="Conta interna" classe="bg-gray-100 text-gray-500" />}
              </div>
              {a.ultimaFalha && (
                <p className="mt-1 truncate text-xs text-red-600">
                  Cartão recusado em {a.ultimaFalha}
                  {a.motivoFalha ? `: ${a.motivoFalha}` : ""}
                </p>
              )}
            </div>
            <div className="shrink-0 text-right text-xs">
              <p className="font-medium text-[#111827]">{quando(a)}</p>
              {a.debitoAgendado && <p className="text-gray-500">débito agendado {formatarDataIso(a.debitoAgendado)}</p>}
              {a.ultimoPagamento && <p className="text-gray-400">último pgto {a.ultimoPagamento}</p>}
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-gray-300" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ListaCobrancas({ itens }: { itens: Cobranca[] }) {
  return (
    <ul className="divide-y divide-gray-100 border-t border-gray-100">
      {itens.map((c) => {
        const descricao =
          c.status === "falhou" && c.motivoFalha
            ? `${c.metodo === "cartao" ? "Recusada" : "Não paga"}: ${c.motivoFalha}`
            : [
                (c.origem && ORIGENS[c.origem]) || (c.metodo === "cartao" ? "Cobrança no cartão" : "Cobrança Pix"),
                c.vencimento ? `mensalidade de ${formatarDataIso(c.vencimento)}` : null,
              ]
                .filter(Boolean)
                .join(" · ");
        return (
          <li key={c.id}>
            <Link
              href={`/admin/usuarios/${c.usuarioId}`}
              className="flex cursor-pointer items-center gap-3 px-5 py-3 transition hover:bg-gray-50 active:scale-[0.99]"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {c.nome ?? `Usuário #${c.usuarioId}`}
                  {c.contaInterna && <span className="ml-2 text-xs font-normal text-gray-400">(conta interna)</span>}
                </p>
                <p className={`truncate text-xs ${c.status === "falhou" ? "text-red-600" : "text-gray-500"}`}>{descricao}</p>
                <div className="mt-1.5">
                  <Selo
                    rotulo={c.metodo === "cartao" ? "Cartão" : "Pix"}
                    classe={c.metodo === "cartao" ? "bg-sky-50 text-sky-700" : "bg-brand-green/10 text-[#00814e]"}
                  />
                </div>
              </div>
              <div className="shrink-0 text-right text-xs">
                <p className="text-sm font-semibold tabular-nums text-[#111827]">{formatarCentavos(c.valorCentavos)}</p>
                <p className="text-gray-500">{c.pagaEm ? `paga em ${c.pagaEm}` : `criada em ${c.criadaEm}`}</p>
              </div>
              <Selo {...statusCobranca(c)} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
