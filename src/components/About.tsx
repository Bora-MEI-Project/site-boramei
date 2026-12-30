import { CONTEUDO, EYEBROW, H2, NUM, SECAO_BRANCA, TEXTO } from "./estilo";

export default function About() {
  return (
    <section id="sobre" className={SECAO_BRANCA}>
      <div className={`${CONTEUDO} grid grid-cols-1 items-center gap-10 md:grid-cols-[1.15fr_0.85fr]`}>
        <div>
          <span className={EYEBROW}>Sobre a BoraMEI</span>
          <h2 className={H2}>Tecnologia para a vida real de quem empreende</h2>
          <p className={`mt-5 text-lg ${TEXTO}`}>
            A BoraMEI nasceu para aproximar a tecnologia da rotina de quem empreende. Atender clientes, vender e cuidar das obrigações faz parte do dia a dia do MEI, e nossa proposta é tornar essas tarefas mais práticas, com um assistente inteligente no WhatsApp e planos acessíveis.
          </p>
          <p className={`mt-4 ${TEXTO}`}>A BoraMEI é um produto da MN Software.</p>
          <p className="mt-5 font-bold text-[#201333]">Converse. Resolva. Cresça.</p>
        </div>

        {/* shortcut: sem foto do Yuri até a BoraMEI enviar uma autorizada (proposta Hagile) */}
        <div className="grid place-items-center rounded-[22px] border border-[#e6dfee] bg-[#f1ebf8] p-10 text-center">
          <span className={NUM}>YM</span>
          <h3 className="mt-4 text-xl font-bold text-[#201333]">Yuri Matos</h3>
          <p className={`mt-1 ${TEXTO}`}>Sócio e CEO da MN Software</p>
        </div>
      </div>
    </section>
  );
}
