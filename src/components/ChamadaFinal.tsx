import { WHATSAPP_LINK } from "@/lib/contato";

export default function ChamadaFinal() {
  return (
    <section className="bg-brand-purple py-20 px-6 text-center text-white">
      <h2 className="text-3xl md:text-4xl font-bold mb-4">Bora simplificar seu MEI?</h2>
      <p className="text-lg text-white/90 max-w-2xl mx-auto">
        Conheça a BoraMEI e descubra uma maneira mais prática de acompanhar suas obrigações pelo WhatsApp.
      </p>
      <p className="mt-4 text-lg font-bold">Planos a partir de R$ 9,90 por mês.</p>
      <a
        href={WHATSAPP_LINK}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-8 inline-flex items-center justify-center bg-white text-brand-purple font-bold px-8 py-4 rounded-full transition-all active:scale-95 hover:scale-105 cursor-pointer"
      >
        Conhecer a BoraMEI
      </a>
    </section>
  );
}
