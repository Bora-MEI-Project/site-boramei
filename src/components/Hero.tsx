import Image from "next/image";
import { WHATSAPP_LINK } from "@/lib/contato";

export default function Hero() {
  return (
    <section id="inicio" className="scroll-mt-20 relative overflow-hidden bg-brand-bgLight px-6 pt-10 pb-16 md:pt-14 md:pb-24">
      <div className="absolute top-0 right-0 z-0 h-[380px] w-[380px] sm:h-[700px] sm:w-[700px] rounded-full bg-brand-purple/25 blur-3xl"></div>
      <div className="absolute -bottom-24 -left-24 z-0 h-[280px] w-[280px] sm:h-[500px] sm:w-[500px] rounded-full bg-brand-green/25 blur-3xl"></div>

      <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 md:grid-cols-2">
        {/* No celular o texto, o preço e o botão vêm antes da imagem */}
        <div className="flex flex-col items-start text-left">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-4 py-1.5 text-xs font-semibold text-green-700 ring-1 ring-inset ring-brand-green/30 uppercase tracking-wider">
            Assistente inteligente para microempreendedores
          </span>

          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-gray-900 sm:text-5xl md:text-6xl leading-tight">
            Seu MEI mais simples. <span className="text-brand-purple">Diretamente pelo WhatsApp.</span>
          </h1>

          <p className="mt-6 text-base text-gray-600 sm:text-lg max-w-lg leading-relaxed">
            Gere sua guia DAS, receba lembretes de vencimento e faça a declaração anual com um assistente inteligente feito para quem trabalha por conta própria.
          </p>

          <p className="mt-4 text-lg font-bold text-gray-900">Planos a partir de R$ 9,90 por mês.</p>

          <div className="mt-8 flex flex-wrap gap-4 w-full sm:w-auto">
            <a
              href={WHATSAPP_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto justify-center inline-flex items-center bg-brand-purple hover:bg-opacity-90 text-white font-bold px-8 py-4 rounded-full transition-all duration-200 shadow-xl shadow-purple-200 hover:scale-105 active:scale-95 cursor-pointer"
            >
              Conhecer a BoraMEI
            </a>
            <a
              href="#demonstracao"
              className="w-full sm:w-auto justify-center inline-flex items-center border-2 border-brand-green text-green-700 hover:bg-green-50 font-bold px-8 py-4 rounded-full transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
            >
              Ver como funciona
            </a>
          </div>

          <p className="mt-4 text-xs text-gray-500">A mensalidade corresponde ao acesso à ferramenta.</p>
        </div>

        <div className="relative flex justify-center lg:justify-end">
          <div className="relative w-full max-w-xs sm:max-w-sm lg:max-w-md mt-4 md:mt-0">
            <div className="relative h-64 sm:h-80 md:h-[420px] w-full overflow-hidden rounded-3xl ring-4 ring-white shadow-2xl shadow-purple-200/60">
              <Image
                src="/foto-mei.jpg"
                alt="Microempreendedora usando o celular no seu negócio"
                fill
                sizes="(min-width: 1024px) 448px, (min-width: 768px) 384px, 320px"
                className="object-cover"
                priority
              />
            </div>
            <div className="hidden sm:block absolute -bottom-8 -left-8 w-36 lg:w-44 h-24 lg:h-28 rounded-2xl overflow-hidden ring-4 ring-white shadow-xl -rotate-6">
              <Image src="/foto-whatsapp.jpg" alt="Conversa com a BoraMEI no WhatsApp" fill sizes="176px" className="object-cover" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
