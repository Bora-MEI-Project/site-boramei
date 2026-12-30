import { WHATSAPP_LINK } from "@/lib/contato";

// Primeira dobra conforme a proposta visual da Hagile (30/12/2026): fundo escuro, destaque verde
// e um celular com o texto da conversa real de teste.
const FAIXA = ["Pelo WhatsApp", "Recursos para a rotina do MEI", "Planos mensais"];

export default function Hero() {
  return (
    <>
      <section id="inicio" className="scroll-mt-20 relative overflow-hidden bg-[#1c1031] px-6 pt-12 pb-16 md:pt-16 md:pb-20">
        <div className="absolute -top-40 right-0 z-0 h-[420px] w-[420px] sm:h-[700px] sm:w-[700px] rounded-full bg-[#492177] blur-3xl opacity-70"></div>

        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 md:grid-cols-[1.15fr_0.85fr]">
          {/* No celular o texto, o preço e o botão vêm antes do celular ilustrativo */}
          <div className="flex flex-col items-start text-left">
            <span className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#82f1c9]">
              Assistente inteligente para microempreendedores
            </span>

            <h1 className="mt-5 max-w-3xl text-4xl font-extrabold tracking-tight text-white sm:text-5xl md:text-6xl leading-tight">
              Seu MEI mais simples. <span className="text-brand-green">Diretamente pelo WhatsApp.</span>
            </h1>

            <p className="mt-6 text-base text-[#d9cee8] sm:text-lg max-w-lg leading-relaxed">
              Solicite guias DAS, receba lembretes de vencimento e acompanhe suas obrigações com um assistente inteligente feito para quem trabalha por conta própria.
            </p>

            <p className="mt-4 text-lg font-bold text-white">Planos a partir de R$ 9,90 por mês.</p>

            <div className="mt-8 flex flex-wrap gap-4 w-full sm:w-auto">
              <a
                href={WHATSAPP_LINK}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto justify-center inline-flex items-center bg-brand-green text-[#17242a] hover:brightness-95 font-bold px-8 py-4 rounded-full transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
              >
                Conhecer a BoraMEI
              </a>
              <a
                href="#demonstracao"
                className="w-full sm:w-auto justify-center inline-flex items-center border border-white/30 text-white hover:bg-white/10 font-bold px-8 py-4 rounded-full transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
              >
                Ver como funciona
              </a>
            </div>

            <p className="mt-4 text-xs text-[#bdb0ce]">Solução privada. A mensalidade não inclui o pagamento de tributos.</p>
          </div>

          <div className="flex justify-center">
            <div className="w-[270px] rounded-[36px] border-[7px] border-[#0c0718] bg-[#111a28] p-2 shadow-2xl md:rotate-3">
              <div className="overflow-hidden rounded-[24px] bg-[#0b141a]">
                <div className="bg-[#202c33] px-4 py-3 text-sm font-bold text-white">BoraMEI · Assistente</div>
                {/* Texto da conversa real de teste (29/12/2026), o mesmo das capturas da demonstração */}
                <div className="flex min-h-[360px] flex-col gap-2.5 p-3 text-[13px] leading-snug text-[#e9edef]" aria-label="Exemplo de conversa com a BoraMEI no WhatsApp">
                  <p className="self-end max-w-[85%] rounded-lg rounded-tr-none bg-[#005c4b] px-3 py-2">Bom dia Bora, gostaria de receber minha guia das</p>
                  <div className="self-start max-w-[85%] rounded-lg rounded-tl-none bg-[#202c33] p-2">
                    <div className="flex items-center gap-2 rounded-md bg-[#1a2329] p-2">
                      <span className="rounded bg-red-600 px-1 py-0.5 text-[9px] font-bold text-white">PDF</span>
                      <span className="text-xs">DAS-MEI-202611.pdf</span>
                    </div>
                    <p className="mt-1.5 px-1">Guia do MEI (DAS)</p>
                  </div>
                  <p className="self-start max-w-[90%] rounded-lg bg-[#202c33] px-3 py-2">
                    Pronto! Te mandei aqui na conversa o PDF da sua guia do MEI (DAS) de Novembro/2026: <b>R$ 84,22</b>, com vencimento em <b>21/12/2026</b>. 👆
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="border-b border-gray-200 bg-white">
        <ul className="mx-auto grid max-w-7xl grid-cols-1 sm:grid-cols-3 px-6 py-3 text-sm font-bold text-gray-900">
          {FAIXA.map((t) => (
            <li key={t} className="py-2 sm:text-center"><span className="text-green-700">✓</span> {t}</li>
          ))}
        </ul>
      </div>
    </>
  );
}
