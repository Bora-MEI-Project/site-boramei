import { WHATSAPP_LINK } from "@/lib/contato";
import { BTN, CONTEUDO, EYEBROW, H2, INTRO, SECAO_BRANCA, TEXTO } from "./estilo";

// Vídeo da demonstração (proposta Hagile, 20–40 s, legendado, sem dados de clientes).
// Enquanto for null o bloco do vídeo não aparece. Para publicar: coloque o arquivo em public/demo/
// (ex.: "/demo/video.mp4") e a capa em POSTER.
const VIDEO: string | null = null;
const POSTER = "/demo/video-capa.webp";

const CARDS = [
  { titulo: "Gere sua guia", texto: "Veja como iniciar um pedido pelo chat.", href: "#como-funciona" },
  { titulo: "Acompanhe seus prazos", texto: "Conheça os lembretes de vencimento.", href: "#recursos" },
  { titulo: "Conheça outros recursos", texto: "Veja o que está no Básico e no Essencial.", href: "#planos" },
];

export default function Demonstracao() {
  return (
    <section id="demonstracao" className={SECAO_BRANCA}>
      <div className={CONTEUDO}>
        <div className={INTRO}>
          <span className={EYEBROW}>Na prática</span>
          <h2 className={H2}>Veja como a BoraMEI funciona na prática</h2>
          <p className={`mt-3 text-lg ${TEXTO}`}>
            Você não precisa conhecer sistemas complexos para entender a proposta da BoraMEI. Veja um exemplo de como gerar sua guia DAS pelo WhatsApp e acompanhar o retorno da ferramenta.
          </p>
        </div>

        {VIDEO && (
          <div className="mb-12 overflow-hidden rounded-[22px] bg-gradient-to-br from-[#2c1949] to-[#150d29] p-3">
            <video controls preload="none" poster={POSTER} className="w-full rounded-2xl" aria-label="Vídeo: pedido da guia DAS pelo WhatsApp e recebimento do documento">
              <source src={VIDEO} />
            </video>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {CARDS.map((c) => (
            <a key={c.titulo} href={c.href} className="rounded-2xl border border-[#e6dfee] p-6 transition-colors hover:border-brand-purple">
              <h3 className="text-lg font-bold text-[#201333]">{c.titulo}</h3>
              <p className={`mt-2 text-sm ${TEXTO}`}>{c.texto}</p>
            </a>
          ))}
        </div>

        <a href={WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className={`mt-10 ${BTN}`}>
          Conhecer a BoraMEI
        </a>
      </div>
    </section>
  );
}
