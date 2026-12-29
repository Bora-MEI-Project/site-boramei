export default function About() {
  return (
    <section id="sobre" className="scroll-mt-20 bg-white py-20 px-6">
      <div className="max-w-3xl mx-auto text-center">
        <span className="text-brand-purple font-bold text-sm uppercase tracking-wider block mb-3">Sobre a BoraMEI</span>
        <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-6 leading-tight">Tecnologia para a vida real de quem empreende</h2>
        <p className="text-gray-600 text-lg leading-relaxed">
          A BoraMEI nasceu para aproximar a tecnologia da rotina de quem empreende. Atender clientes, vender e cuidar das obrigações faz parte do dia a dia do MEI, e nossa proposta é tornar essas tarefas mais práticas, com um assistente inteligente no WhatsApp e planos acessíveis. A BoraMEI é um produto da MN Software, liderada por Yuri Matos, sócio e CEO.
        </p>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-6 text-left">
          <div className="rounded-2xl bg-brand-bgLight border border-gray-100 p-6">
            <p className="font-bold text-gray-900">Suporte humano</p>
            <p className="text-gray-600 mt-1">De segunda a sexta, das 9h às 17h.</p>
          </div>
          <div className="rounded-2xl bg-brand-bgLight border border-gray-100 p-6">
            <p className="font-bold text-gray-900">Planos a partir de R$ 9,90/mês</p>
            <p className="text-gray-600 mt-1">Pix ou cartão de crédito.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
