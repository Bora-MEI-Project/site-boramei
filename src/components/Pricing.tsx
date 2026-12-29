import { WHATSAPP_LINK } from "@/lib/contato";

const PLANOS = [
  {
    nome: "Básico",
    preco: "9,90",
    paraQuem: "Para acompanhar as obrigações essenciais do MEI",
    botao: "Assinar Básico",
    destaque: "border-brand-purple/40",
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
    preco: "35,90",
    paraQuem: "Para quem também emite notas e quer acompanhar o financeiro",
    botao: "Assinar Essencial",
    destaque: "border-brand-green",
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
    <section id="planos" className="scroll-mt-20 py-20 bg-white px-4">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-14">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Do essencial da rotina a uma gestão mais ampla</h2>
          <p className="text-gray-600 text-lg">Escolha a assinatura que atende ao momento do seu negócio.</p>
        </div>

        {/* No celular os cards empilham, com todas as linhas da comparação */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {PLANOS.map((p) => (
            <div key={p.nome} className={`flex flex-col p-8 rounded-3xl border-2 ${p.destaque} bg-white shadow-lg`}>
              <h3 className="text-3xl font-bold text-gray-900">{p.nome}</h3>
              <p className="mt-2 text-gray-600">{p.paraQuem}</p>
              <p className="mt-6 flex items-baseline gap-1">
                <span className="text-2xl font-bold text-gray-900">R$</span>
                <span className="text-5xl font-extrabold text-gray-900">{p.preco}</span>
                <span className="text-gray-500 font-medium">/mês</span>
              </p>

              <dl className="mt-8 mb-10 divide-y divide-gray-100 flex-grow">
                {p.itens.map(([item, valor]) => (
                  <div key={item} className="flex justify-between gap-4 py-3 text-sm">
                    <dt className="text-gray-700">{item}</dt>
                    <dd className={`text-right font-semibold ${valor === "Não incluído" || valor === "Não necessário" ? "text-gray-400" : "text-gray-900"}`}>
                      {valor}
                    </dd>
                  </div>
                ))}
              </dl>

              <a
                href={WHATSAPP_LINK}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full text-center py-4 rounded-full bg-brand-purple hover:bg-opacity-90 text-white text-lg font-bold transition-all active:scale-95 cursor-pointer"
              >
                {p.botao}
              </a>
            </div>
          ))}
        </div>

        <p className="mt-10 text-sm text-gray-600 leading-relaxed max-w-3xl mx-auto text-center">
          A mensalidade corresponde ao acesso à ferramenta. O pagamento do DAS e dos demais tributos do MEI é feito pelo empreendedor. Interações com a IA acima de 1.000 por mês são cobradas à parte. A emissão de notas exige certificado digital, cobrado à parte (R$ 80,00 por ano), e CNH Digital.
        </p>
      </div>
    </section>
  );
}
