import { WHATSAPP_LINK } from "@/lib/contato";

export default function ChamadaFinal() {
  return (
    <section className="bg-[#52208c] py-16 md:py-20 px-6 text-center text-white">
      <h2 className="text-3xl md:text-[42px] font-bold leading-tight tracking-tight">Bora simplificar seu MEI?</h2>
      <p className="mt-4 text-lg text-[#eee2fb] max-w-2xl mx-auto">
        Conheça a BoraMEI e descubra uma maneira mais prática de acompanhar suas obrigações pelo WhatsApp.
      </p>
      <p className="mt-4 text-lg font-bold">Planos a partir de R$ 9,90 por mês.</p>
      <a
        href={WHATSAPP_LINK}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-8 inline-flex items-center justify-center rounded-full bg-brand-green px-8 py-4 font-bold text-[#17242a] transition-all hover:scale-105 active:scale-95 cursor-pointer"
      >
        Conhecer a BoraMEI pelo WhatsApp
      </a>
    </section>
  );
}
