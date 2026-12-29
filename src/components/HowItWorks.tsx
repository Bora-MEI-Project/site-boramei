import { WHATSAPP_EXIBICAO, WHATSAPP_LINK } from "@/lib/contato";

const PASSOS = [
  { titulo: "Chame a BoraMEI no WhatsApp", texto: `${WHATSAPP_EXIBICAO}.` },
  { titulo: "Faça seu cadastro", texto: "Informe o CNPJ do seu MEI na própria conversa." },
  { titulo: "Escolha seu plano", texto: "Básico ou Essencial, com pagamento por Pix ou cartão de crédito." },
  { titulo: "Comece a usar", texto: "Gere sua guia, receba os lembretes e use os recursos do seu plano." },
];

export default function HowItWorks() {
  return (
    <section id="como-funciona" className="scroll-mt-20 bg-white py-20 px-6">
      <div className="max-w-7xl mx-auto text-center">
        <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-12">Começar é simples</h2>

        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {PASSOS.map((p, i) => (
            <li key={p.titulo} className="flex flex-col items-center text-center">
              <span className="w-12 h-12 rounded-full bg-brand-purple/10 text-brand-purple font-bold flex items-center justify-center text-lg mb-5">
                {i + 1}
              </span>
              <h3 className="text-lg font-bold text-gray-900 mb-2">{p.titulo}</h3>
              <p className="text-gray-600 leading-relaxed max-w-xs">{p.texto}</p>
            </li>
          ))}
        </ol>

        <a
          href={WHATSAPP_LINK}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-12 inline-flex items-center justify-center bg-brand-purple hover:bg-opacity-90 text-white font-bold px-8 py-4 rounded-full transition-all duration-200 shadow-lg shadow-purple-200 active:scale-95 cursor-pointer"
        >
          Começar pelo WhatsApp
        </a>
      </div>
    </section>
  );
}
