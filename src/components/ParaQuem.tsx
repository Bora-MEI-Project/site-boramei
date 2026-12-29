const PERFIS = [
  { titulo: "Profissionais de beleza", texto: "Mais praticidade para organizar as obrigações entre um atendimento e outro." },
  { titulo: "Prestadores de serviços", texto: "Gere documentos e acompanhe sua rotina pelo celular." },
  { titulo: "Pequenos comerciantes", texto: "Acompanhe as necessidades do negócio com os recursos de gestão." },
  { titulo: "Quem começou agora", texto: "Conheça recursos que ajudam a construir uma rotina mais organizada." },
];

export default function ParaQuem() {
  return (
    <section id="para-quem" className="scroll-mt-20 bg-brand-bgLight py-20 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Feito para quem trabalha por conta própria</h2>
          <p className="text-gray-600 text-lg leading-relaxed">
            Se você tem um MEI, sabe que cuidar dos clientes e das obrigações exige atenção. A BoraMEI foi desenvolvida para ajudar a simplificar essas tarefas.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {PERFIS.map((p) => (
            <div key={p.titulo} className="bg-white rounded-2xl p-7 border border-gray-100">
              <h3 className="text-lg font-bold text-gray-900 mb-2">{p.titulo}</h3>
              <p className="text-gray-600 leading-relaxed">{p.texto}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
