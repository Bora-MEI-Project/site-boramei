import { WHATSAPP_EXIBICAO, WHATSAPP_LINK } from "@/lib/contato";
import { BTN, CONTEUDO, EYEBROW, H2, INTRO, NUM, SECAO_BRANCA, TEXTO, num } from "./estilo";

const PASSOS = [
  { titulo: "Chame a BoraMEI no WhatsApp", texto: `${WHATSAPP_EXIBICAO}.` },
  { titulo: "Faça seu cadastro", texto: "Informe o CNPJ do seu MEI na própria conversa." },
  { titulo: "Escolha seu plano", texto: "Básico ou Essencial, com pagamento por Pix ou cartão de crédito." },
  { titulo: "Comece a usar", texto: "Gere sua guia, receba os lembretes e use os recursos do seu plano." },
];

export default function HowItWorks() {
  return (
    <section id="como-funciona" className={SECAO_BRANCA}>
      <div className={CONTEUDO}>
        <div className={INTRO}>
          <span className={EYEBROW}>Como começar</span>
          <h2 className={H2}>Começar é simples</h2>
          <p className={`mt-3 text-lg ${TEXTO}`}>Uma experiência pensada para quem já usa o WhatsApp no dia a dia.</p>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {PASSOS.map((p, i) => (
            <li key={p.titulo} className="border-t-[3px] border-[#bba3de] pt-4">
              <span className={NUM}>{num(i)}</span>
              <h3 className="mt-3 mb-2 text-lg font-bold text-[#201333]">{p.titulo}</h3>
              <p className={`text-sm ${TEXTO}`}>{p.texto}</p>
            </li>
          ))}
        </ol>

        <a href={WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className={`mt-10 ${BTN}`}>
          Começar pelo WhatsApp
        </a>
      </div>
    </section>
  );
}
