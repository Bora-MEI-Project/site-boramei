import { CONTEUDO, EYEBROW, H2, INTRO, NUM, SECAO_TINT, TEXTO, num } from "./estilo";

const PERFIS = [
  { titulo: "Profissionais de beleza", texto: "Mais praticidade para organizar as obrigações entre um atendimento e outro." },
  { titulo: "Prestadores de serviços", texto: "Gere documentos e acompanhe sua rotina pelo celular." },
  { titulo: "Pequenos comerciantes", texto: "Acompanhe as necessidades do negócio com os recursos de gestão." },
  { titulo: "Quem começou agora", texto: "Conheça recursos que ajudam a construir uma rotina mais organizada." },
];

export default function ParaQuem() {
  return (
    <section id="para-quem" className={SECAO_TINT}>
      <div className={CONTEUDO}>
        <div className={INTRO}>
          <span className={EYEBROW}>Para quem é</span>
          <h2 className={H2}>Feito para quem trabalha por conta própria</h2>
          <p className={`mt-3 text-lg ${TEXTO}`}>
            Se você tem um MEI, sabe que cuidar dos clientes e das obrigações exige atenção. A BoraMEI foi desenvolvida para ajudar a simplificar essas tarefas.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PERFIS.map((p, i) => (
            <article key={p.titulo} className="rounded-2xl border border-[#e6dfee] bg-[#f9f7fd] p-6">
              <span className={NUM}>{num(i)}</span>
              <h3 className="mt-4 mb-2 text-lg font-bold text-[#201333]">{p.titulo}</h3>
              <p className={`text-sm ${TEXTO}`}>{p.texto}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
