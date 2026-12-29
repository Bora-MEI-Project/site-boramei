// Guia MEI sem números: os valores antigos (limite, DAS, funcionários, INSS) saíram até a revisão do
// responsável contábil (manual 4.11). Por enquanto só a introdução e as fontes oficiais.
const FONTES = [
  { href: "https://www.gov.br/empresas-e-negocios/pt-br/empreendedor", label: "Portal do Empreendedor (gov.br)" },
  { href: "https://www8.receita.fazenda.gov.br/SimplesNacional/", label: "Portal do Simples Nacional (Receita Federal)" },
];

export default function MeiInfo() {
  return (
    <section id="guia-mei" className="scroll-mt-20 bg-brand-bgLight py-20 px-6">
      <div className="max-w-3xl mx-auto text-center">
        <span className="inline-flex rounded-full bg-brand-purple/10 px-4 py-1.5 text-xs font-semibold text-brand-purple uppercase tracking-wider mb-4">
          Guia MEI
        </span>
        <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Informação para empreender com mais clareza</h2>
        <p className="text-gray-600 text-lg leading-relaxed">
          Entender as obrigações do MEI ajuda a organizar a rotina do negócio. Consulte conteúdos sobre guias, prazos, declaração anual e outras informações relevantes, com referências oficiais e data de atualização.
        </p>
        <ul className="mt-8 space-y-2">
          {FONTES.map((f) => (
            <li key={f.href}>
              <a href={f.href} target="_blank" rel="noopener noreferrer" className="text-brand-purple font-semibold underline">
                {f.label}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-xs text-gray-500">Atualizado em dezembro de 2026.</p>
      </div>
    </section>
  );
}
