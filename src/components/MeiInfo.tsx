import { CONTEUDO, EYEBROW, H2, SECAO_TINT, TEXTO } from "./estilo";

// Guia MEI sem números: os valores antigos (limite, DAS, funcionários, INSS) saíram até a revisão do
// responsável contábil (manual 4.11). Por enquanto só a introdução e as fontes oficiais.
const FONTES = [
  { href: "https://www.gov.br/empresas-e-negocios/pt-br/empreendedor", label: "Portal do Empreendedor (gov.br)" },
  { href: "https://www8.receita.fazenda.gov.br/SimplesNacional/", label: "Portal do Simples Nacional (Receita Federal)" },
];

export default function MeiInfo() {
  return (
    <section id="guia-mei" className={SECAO_TINT}>
      <div className={`${CONTEUDO} grid grid-cols-1 items-center gap-8 rounded-[20px] bg-[#f1ebf8] p-7 md:grid-cols-2 md:p-10`}>
        <div>
          <span className={EYEBROW}>Guia MEI</span>
          <h2 className={H2}>Informação para empreender com mais clareza</h2>
          <p className={`mt-3 ${TEXTO}`}>
            Entender as obrigações do MEI ajuda a organizar a rotina do negócio. Consulte conteúdos sobre guias, prazos, declaração anual e outras informações relevantes, com referências oficiais e data de atualização.
          </p>
          <p className="mt-4 text-xs text-[#665a78]">Atualizado em dezembro de 2026.</p>
        </div>
        <ul className="space-y-3">
          {FONTES.map((f) => (
            <li key={f.href}>
              <a href={f.href} target="_blank" rel="noopener noreferrer" className="flex rounded-full border border-[#d7cbe6] bg-white px-6 py-3.5 font-bold text-[#201333] transition-all hover:border-brand-purple active:scale-95 cursor-pointer">
                {f.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
