import { WHATSAPP_LINK } from "@/lib/contato";
import { BTN, BTN_GHOST, CONTEUDO, EYEBROW, H2, INTRO, SECAO_BRANCA, TEXTO } from "./estilo";

const PLANOS = [
  {
    nome: "Básico",
    rotulo: "Obrigações essenciais",
    preco: "9,90",
    paraQuem: "Para acompanhar as obrigações essenciais do MEI",
    botao: "Assinar Básico",
    destaque: false,
    itens: [
      ["Guia DAS pelo WhatsApp", "Incluído"],
      ["Lembretes de vencimento", "Incluído"],
      ["Declaração anual (DASN-SIMEI): preparação e envio", "Incluído"],
      ["Assistência por IA", "Até 1.000 interações/mês"],
      ["Emissão de NFS-e, NF-e e CT-e", "Não incluído"],
      ["Painel financeiro", "Não incluído"],
      ["Certificado digital", "Não necessário"],
    ],
  },
  {
    nome: "Essencial",
    rotulo: "Mais recursos de gestão",
    preco: "35,90",
    paraQuem: "Para quem também emite notas e quer acompanhar o financeiro",
    botao: "Assinar Essencial",
    destaque: true,
    itens: [
      ["Guia DAS pelo WhatsApp", "Incluído"],
      ["Lembretes de vencimento", "Incluído"],
      ["Declaração anual (DASN-SIMEI): preparação e envio", "Incluído"],
      ["Assistência por IA", "Até 1.000 interações/mês"],
      ["Emissão de NFS-e, NF-e e CT-e", "Incluído (exige certificado digital)"],
      ["Painel financeiro", "Incluído"],
      ["Certificado digital", "Contratação adicional: R$ 80,00/ano"],
    ],
  },
];

export default function Pricing() {
  return (
    <section id="planos" className={SECAO_BRANCA}>
      <div className={CONTEUDO}>
        <div className={INTRO}>
          <span className={EYEBROW}>Planos e preços</span>
          <h2 className={H2}>Do essencial da rotina a uma gestão mais ampla</h2>
          <p className={`mt-3 text-lg ${TEXTO}`}>Escolha a assinatura que atende ao momento do seu negócio.</p>
        </div>

        {/* No celular os cards empilham, com todas as linhas da comparação */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {PLANOS.map((p) => (
            <article key={p.nome} className={`flex flex-col rounded-[20px] bg-white p-7 ${p.destaque ? "border-2 border-brand-purple" : "border border-[#dfd4ec]"}`}>
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-[#694ca0]">{p.rotulo}</p>
              <h3 className="mt-1 text-2xl font-bold text-[#201333]">{p.nome}</h3>
              <p className="mt-3 text-[43px] font-extrabold tracking-tight text-[#201333]">
                R$ {p.preco}<span className="ml-1 text-sm font-normal tracking-normal text-[#675d76]">/mês</span>
              </p>
              <p className={`text-sm ${TEXTO}`}>{p.paraQuem}</p>

              <dl className="mt-6 mb-8 flex-grow divide-y divide-[#eee9f3]">
                {p.itens.map(([item, valor]) => {
                  const fora = valor === "Não incluído" || valor === "Não necessário";
                  return (
                    <div key={item} className="flex justify-between gap-4 py-2.5 text-sm">
                      <dt className="text-[#201333]">
                        <span aria-hidden className={`mr-2 font-black ${fora ? "text-gray-300" : "text-[#008c6c]"}`}>{fora ? "–" : "✓"}</span>
                        {item}
                      </dt>
                      <dd className={`text-right font-semibold ${fora ? "text-gray-400" : "text-[#201333]"}`}>{valor}</dd>
                    </div>
                  );
                })}
              </dl>

              <a href={WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className={`w-full ${p.destaque ? BTN : BTN_GHOST}`}>
                {p.botao}
              </a>
            </article>
          ))}
        </div>

        <p className="mt-6 max-w-3xl text-xs leading-relaxed text-[#665a78]">
          A mensalidade corresponde ao acesso à ferramenta. O pagamento do DAS e dos demais tributos do MEI é feito pelo empreendedor. Interações com a IA acima de 1.000 por mês são cobradas à parte. A emissão de notas exige certificado digital, cobrado à parte (R$ 80,00 por ano), e CNH Digital.
        </p>
      </div>
    </section>
  );
}
