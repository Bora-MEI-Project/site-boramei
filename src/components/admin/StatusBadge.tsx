// Selo da situação da assinatura (coluna situacao da view v_assinatura_cliente,
// migration 0014): ativa, teste, aguardando, suspensa, pendente, cancelada.
// Qualquer outro valor cai no estilo neutro, exibindo o próprio texto — não quebra a tela.
const ESTILOS: Record<string, string> = {
  ativa: "bg-brand-green/10 text-[#00814e]",
  teste: "bg-amber-50 text-amber-700",
  pendente: "bg-amber-50 text-amber-700",
  aguardando: "bg-red-50 text-red-600",
  suspensa: "bg-red-50 text-red-600",
  cancelada: "bg-gray-100 text-gray-500",
};

const ROTULOS: Record<string, string> = {
  ativa: "Ativa",
  teste: "Teste grátis",
  pendente: "1º pagamento pendente",
  aguardando: "Aguardando pagamento",
  suspensa: "Suspensa",
  cancelada: "Cancelada",
};

export default function StatusBadge({ status }: { status: string | null }) {
  if (!status) {
    return <span className="text-xs italic text-gray-400">Sem assinatura</span>;
  }

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        ESTILOS[status] ?? "bg-gray-100 text-gray-600"
      }`}
    >
      {ROTULOS[status] ?? status}
    </span>
  );
}
