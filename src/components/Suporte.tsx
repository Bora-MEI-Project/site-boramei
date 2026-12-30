import Link from "next/link";
import { WHATSAPP_EXIBICAO, WHATSAPP_LINK } from "@/lib/contato";

// shortcut: bloco de depoimentos fica de fora até a BoraMEI enviar os relatos autorizados (manual 4.9: nunca inventar).
export default function Suporte() {
  return (
    <section id="suporte" className="scroll-mt-20 bg-brand-bgLight py-20 px-6">
      <div className="max-w-3xl mx-auto text-center">
        <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-6">Transparência em cada etapa</h2>
        <p className="text-gray-600 text-lg leading-relaxed">
          A BoraMEI é uma ferramenta privada de assinatura. Suporte humano de segunda a sexta, das 9h às 17h, pelo WhatsApp {WHATSAPP_EXIBICAO}. Seus dados são tratados conforme a nossa{" "}
          <Link href="/privacidade" className="text-brand-purple font-semibold underline">Política de Privacidade</Link>.
        </p>
        <p className="mt-4 text-gray-600 leading-relaxed">
          As respostas da IA podem conter erros. Confira as informações e, em situações específicas, procure orientação de um contador.
        </p>
        <p className="mt-8 font-bold text-gray-900">Precisa de ajuda?</p>
        <a
          href={WHATSAPP_LINK}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center justify-center border-2 border-brand-purple text-brand-purple hover:bg-brand-purple/10 font-bold px-8 py-3 rounded-full transition-all active:scale-95 cursor-pointer"
        >
          Entrar em contato
        </a>
      </div>
    </section>
  );
}
