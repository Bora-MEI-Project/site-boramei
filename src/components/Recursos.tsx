const RECURSOS = [
  { titulo: "Guia DAS", texto: "Gere sua guia mensal pelo WhatsApp. O pagamento do tributo é feito por você.", plano: "Básico e Essencial" },
  { titulo: "Lembretes de vencimento", texto: "Receba avisos antes do vencimento das suas obrigações.", plano: "Básico e Essencial" },
  { titulo: "Declaração anual (DASN-SIMEI)", texto: "A BoraMEI prepara e transmite a sua declaração anual.", plano: "Básico e Essencial" },
  { titulo: "Assistência por IA", texto: "Tire dúvidas da rotina do MEI, até 1.000 interações por mês.", plano: "Básico e Essencial" },
  { titulo: "Emissão de notas", texto: "Emita NFS-e, NF-e e CT-e. Exige certificado digital.", plano: "Essencial" },
  { titulo: "Painel financeiro", texto: "Envie as informações pelo WhatsApp e acompanhe tudo no painel.", plano: "Essencial" },
  { titulo: "Certificado digital", texto: "Necessário para emitir notas. Exige CNH Digital. R$ 80,00/ano, cobrado à parte.", plano: "Contratação adicional" },
];

export default function Recursos() {
  return (
    <section id="recursos" className="scroll-mt-20 bg-brand-bgLight py-20 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Recursos para o dia a dia do MEI</h2>
          <p className="text-gray-600 text-lg leading-relaxed">
            Da organização dos vencimentos à emissão de notas, conheça os recursos da BoraMEI e escolha a assinatura que faz sentido para sua rotina.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {RECURSOS.map((r) => (
            <div key={r.titulo} className="bg-white rounded-2xl p-7 border border-gray-100 flex flex-col">
              <h3 className="text-xl font-bold text-gray-900 mb-2">{r.titulo}</h3>
              <p className="text-gray-600 leading-relaxed flex-grow">{r.texto}</p>
              <p className="mt-4 text-sm font-semibold text-brand-purple">{r.plano}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
