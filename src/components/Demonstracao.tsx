import Image from "next/image";
import { WHATSAPP_LINK } from "@/lib/contato";

const CARDS = [
  { titulo: "Gere sua guia", texto: "Veja como iniciar um pedido pelo chat.", href: "#como-funciona" },
  { titulo: "Acompanhe seus prazos", texto: "Conheça os lembretes de vencimento.", href: "#recursos" },
  { titulo: "Conheça outros recursos", texto: "Veja o que está no Básico e no Essencial.", href: "#planos" },
];

// Capturas reais de uma conversa de teste (29/12/2026), sem CNPJ, Pix ou QR Code.
// shortcut: sem o vídeo de 25–35 s do manual; quando gravarem, entra no lugar das capturas (controls, preload="none", poster, legenda).
const CAPTURAS = [
  { src: "/demo/1-pedido.webp", w: 520, h: 64, legenda: "Envie uma mensagem e solicite sua guia", alt: "Mensagem no WhatsApp pedindo a guia DAS para a BoraMEI" },
  { src: "/demo/2-guia.webp", w: 480, h: 138, legenda: "Receba a guia em PDF na conversa", alt: "PDF da guia do MEI (DAS) enviado pela BoraMEI no WhatsApp" },
  { src: "/demo/3-resposta.webp", w: 740, h: 250, legenda: "Confira o retorno da ferramenta", alt: "Resposta da BoraMEI com o valor e o vencimento da guia" },
];

export default function Demonstracao() {
  return (
    <section id="demonstracao" className="scroll-mt-20 bg-white py-20 px-6">
      <div className="max-w-5xl mx-auto text-center">
        <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Veja como a BoraMEI funciona na prática</h2>
        <p className="text-gray-600 text-lg leading-relaxed max-w-3xl mx-auto">
          Você não precisa conhecer sistemas complexos para entender a proposta da BoraMEI. Veja um exemplo de como gerar sua guia DAS pelo WhatsApp e acompanhar o retorno da ferramenta.
        </p>

        <ol className="mt-12 max-w-3xl mx-auto space-y-6 text-left">
          {CAPTURAS.map((c, i) => (
            <li key={c.src}>
              <p className="mb-2 font-semibold text-gray-900">
                <span className="text-brand-purple">0{i + 1}</span> {c.legenda}
              </p>
              {/* unoptimized: já é WebP sem perda; a recompressão do next/image borrava o texto */}
              <Image unoptimized src={c.src} alt={c.alt} width={c.w} height={c.h} className="w-full h-auto rounded-2xl shadow-md" style={{ maxWidth: c.w }} />
            </li>
          ))}
        </ol>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          {CARDS.map((c) => (
            <a key={c.titulo} href={c.href} className="rounded-2xl border border-gray-200 p-6 hover:border-brand-purple transition-colors">
              <h3 className="text-lg font-bold text-gray-900">{c.titulo}</h3>
              <p className="mt-2 text-gray-600">{c.texto}</p>
            </a>
          ))}
        </div>

        <a
          href={WHATSAPP_LINK}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-10 inline-flex items-center justify-center bg-brand-purple hover:bg-opacity-90 text-white font-bold px-8 py-4 rounded-full transition-all duration-200 shadow-lg shadow-purple-200 active:scale-95 cursor-pointer"
        >
          Conhecer a BoraMEI
        </a>
      </div>
    </section>
  );
}
