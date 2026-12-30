import Link from "next/link";
import { WHATSAPP_EXIBICAO, WHATSAPP_LINK } from "@/lib/contato";
import { CONTEUDO, INTRO, NUM_VERDE, SECAO, num } from "./estilo";

// shortcut: bloco de depoimentos fica de fora até a BoraMEI enviar os relatos autorizados (manual 4.9: nunca inventar).
const ITENS = [
  { titulo: "Suporte humano", texto: `De segunda a sexta, das 9h às 17h, pelo WhatsApp ${WHATSAPP_EXIBICAO}.` },
  { titulo: "Privacidade", texto: "Seus dados são tratados conforme a nossa Política de Privacidade.", link: { href: "/privacidade", label: "Política de Privacidade" } },
  { titulo: "Orientação responsável", texto: "As respostas da IA podem conter erros. Confira as informações e, em situações específicas, procure orientação de um contador." },
];

export default function Suporte() {
  return (
    <section id="suporte" className={`${SECAO} bg-[#1c1031] text-white`}>
      <div className={CONTEUDO}>
        <div className={INTRO}>
          <span className="block mb-3 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#82f1c9]">Confiança e suporte</span>
          <h2 className="text-3xl md:text-[42px] font-bold leading-tight tracking-tight">Transparência em cada etapa</h2>
          <p className="mt-3 text-lg text-[#d9cee8]">A BoraMEI é uma ferramenta privada de assinatura. Informações claras para você conhecer a ferramenta e escolher seu plano.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {ITENS.map((it, i) => (
            <article key={it.titulo} className="rounded-2xl border border-[#49375d] bg-[#2a1c42] p-6">
              <span className={NUM_VERDE}>{num(i)}</span>
              <h3 className="mt-4 mb-2 text-lg font-bold">{it.titulo}</h3>
              <p className="text-sm leading-relaxed text-[#d9cee8]">{it.texto}</p>
              {it.link && (
                <Link href={it.link.href} className="mt-3 inline-block text-sm font-bold text-[#80f1c6] hover:underline">{it.link.label}</Link>
              )}
            </article>
          ))}
        </div>

        <a
          href={WHATSAPP_LINK}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-10 inline-flex items-center justify-center rounded-full border border-white/30 px-8 py-4 font-bold text-white transition-all hover:bg-white/10 active:scale-95 cursor-pointer"
        >
          Precisa de ajuda? Entrar em contato
        </a>
      </div>
    </section>
  );
}
