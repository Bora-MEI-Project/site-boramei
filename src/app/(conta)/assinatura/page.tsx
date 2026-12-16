import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CreditCard } from "lucide-react";
import { getSessaoAtual } from "@/lib/dal";
import { buscarAssinaturaCliente, type SituacaoCliente } from "@/lib/assinaturaCliente";
import { isPlanoId, PLANOS } from "@/lib/planos";
import PagarAssinaturaForm from "@/components/PagarAssinaturaForm";

export const metadata: Metadata = {
  title: "Minha assinatura | BoraMEI",
  robots: { index: false, follow: false },
};

const SITUACOES: Record<SituacaoCliente, { rotulo: string; classe: string; texto: string }> = {
  ativa: { rotulo: "Ativa", classe: "bg-emerald-50 text-emerald-700", texto: "Sua assinatura está em dia." },
  teste: { rotulo: "Teste grátis", classe: "bg-amber-50 text-amber-700", texto: "Você está no período de teste grátis. Ative o plano para continuar usando depois do teste." },
  pendente: { rotulo: "Pagamento pendente", classe: "bg-amber-50 text-amber-700", texto: "O primeiro pagamento ainda não foi confirmado." },
  aguardando: { rotulo: "Aguardando pagamento", classe: "bg-red-50 text-red-600", texto: "A mensalidade venceu e ainda não foi paga. Pague para não ter o acesso pausado." },
  suspensa: { rotulo: "Acesso pausado", classe: "bg-red-50 text-red-600", texto: "Seu acesso está pausado. Ative um plano para voltar a usar o BoraMEI (site e WhatsApp), com todos os seus dados." },
};

const FORMAS: Record<string, string> = {
  cartao: "Cartão de crédito",
  pix_automatico: "Pix Automático",
  pix: "Pix",
};

const dataBR = (iso: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : null);
const reais = (centavos: number | null) => (centavos == null ? null : `R$ ${(centavos / 100).toFixed(2).replace(".", ",")}`);

export default async function AssinaturaPage() {
  const sessao = await getSessaoAtual();
  if (!sessao) redirect("/login");

  const a = await buscarAssinaturaCliente(sessao.usuarioId);
  const situacao = a?.situacao ? SITUACOES[a.situacao] : null;
  const podePagar = !a || a.situacao !== "ativa";
  const planoInicial = isPlanoId(a?.planoCodigo) ? a.planoCodigo : "essencial";

  const linhas: [string, string | null][] = a
    ? [
        ["Plano", a.plano ? `${a.plano} · ${reais(a.valorCentavos)}/mês` : null],
        ["Forma de pagamento", a.forma ? FORMAS[a.forma] + (a.forma === "cartao" && a.cartaoFinal ? ` final ${a.cartaoFinal}` : "") : "Nenhuma"],
        [a.situacao === "teste" ? "Teste grátis até" : "Próxima cobrança", dataBR(a.situacao === "teste" ? a.testeAte ?? a.proximaCobranca : a.proximaCobranca)],
        ["Último pagamento", dataBR(a.ultimoPagamento)],
      ]
    : [];

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 md:px-8">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-purple text-white">
          <CreditCard className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-xl font-bold">Minha assinatura</h1>
          <p className="text-sm text-gray-500">Seu plano no BoraMEI e o pagamento</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">Situação</h2>
            {situacao && <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${situacao.classe}`}>{situacao.rotulo}</span>}
          </div>
          <p className="mt-2 text-sm text-gray-600">{situacao?.texto ?? "Você ainda não tem um plano ativo."}</p>
          {linhas.length > 0 && (
            <dl className="mt-5 space-y-3 text-sm">
              {linhas.map(([rotulo, valor]) => (
                <div key={rotulo} className="flex justify-between gap-4 border-t border-gray-100 pt-3">
                  <dt className="text-gray-500">{rotulo}</dt>
                  <dd className="text-right font-medium">{valor ?? "—"}</dd>
                </div>
              ))}
            </dl>
          )}
          {!podePagar && (
            <p className="mt-5 rounded-xl bg-brand-bgLight p-3 text-xs text-gray-600">
              Para trocar de plano ou de forma de pagamento, fale com a gente em contato@boramei.cloud.
            </p>
          )}
        </section>

        {podePagar && (
          <section className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm lg:col-span-7">
            <PagarAssinaturaForm planoInicial={planoInicial} planos={Object.entries(PLANOS).map(([id, p]) => ({ id, nome: p.nome, preco: p.preco }))} />
          </section>
        )}
      </div>
    </main>
  );
}
