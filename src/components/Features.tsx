const BENEFICIOS = [
  { titulo: "Economize tempo", texto: "Menos esforço para acessar diferentes sistemas nas tarefas da rotina." },
  { titulo: "Acompanhe seus prazos", texto: "Receba lembretes de vencimento para organizar as obrigações do MEI." },
  { titulo: "Use um canal familiar", texto: "Peça os recursos disponíveis pelo WhatsApp, em uma conversa com a BoraMEI." },
  { titulo: "Entenda suas obrigações", texto: "Use a assistência por IA para tirar dúvidas, até 1.000 interações por mês." },
  { titulo: "Escolha o que precisa", texto: "Comece pelo essencial ou conte também com emissão de notas e painel financeiro." },
  { titulo: "Dedique atenção ao negócio", texto: "Cuide das tarefas administrativas de forma mais prática." },
];

export default function Features() {
  return (
    <section id="beneficios" className="scroll-mt-20 bg-brand-bgLight py-20 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Mais praticidade para cuidar do seu negócio</h2>
          <p className="text-gray-600 text-lg leading-relaxed">
            Quem trabalha por conta própria tem clientes, vendas e compromissos para administrar. A BoraMEI ajuda a simplificar tarefas do MEI, reunindo recursos em uma experiência integrada ao WhatsApp.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {BENEFICIOS.map((b) => (
            <div key={b.titulo} className="bg-white rounded-2xl p-7 border border-gray-100">
              <h3 className="text-xl font-bold text-gray-900 mb-2">{b.titulo}</h3>
              <p className="text-gray-600 leading-relaxed">{b.texto}</p>
            </div>
          ))}
        </div>

        <div className="text-center mt-12">
          <a href="#recursos" className="inline-flex items-center font-bold text-brand-purple hover:underline">
            Conhecer os recursos da BoraMEI →
          </a>
        </div>
      </div>
    </section>
  );
}
