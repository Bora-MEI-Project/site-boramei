import { CONTEUDO, EYEBROW, H2, INTRO, NUM, SECAO_TINT, TEXTO, TILE, num } from "./estilo";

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
    <section id="beneficios" className={SECAO_TINT}>
      <div className={CONTEUDO}>
        <div className={INTRO}>
          <span className={EYEBROW}>A rotina de quem empreende</span>
          <h2 className={H2}>Mais praticidade para cuidar do seu negócio</h2>
          <p className={`mt-3 text-lg ${TEXTO}`}>
            Quem trabalha por conta própria tem clientes, vendas e compromissos para administrar. A BoraMEI ajuda a simplificar tarefas do MEI, reunindo recursos em uma experiência integrada ao WhatsApp.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {BENEFICIOS.map((b, i) => (
            <article key={b.titulo} className={TILE}>
              <span className={NUM}>{num(i)}</span>
              <h3 className="mt-4 mb-2 text-lg font-bold text-[#201333]">{b.titulo}</h3>
              <p className={`text-sm ${TEXTO}`}>{b.texto}</p>
            </article>
          ))}
        </div>

        <a href="#recursos" className="mt-8 inline-flex font-bold text-brand-purple hover:underline">
          Conhecer os recursos da BoraMEI →
        </a>
      </div>
    </section>
  );
}
