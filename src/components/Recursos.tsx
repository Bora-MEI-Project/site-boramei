import { CONTEUDO, EYEBROW, H2, INTRO, NUM_VERDE, SECAO_TINT, TEXTO, TILE } from "./estilo";

const RECURSOS = [
  { sigla: "DAS", titulo: "Guia DAS", texto: "Gere sua guia mensal pelo WhatsApp. O pagamento do tributo é feito por você.", plano: "Básico e Essencial" },
  { sigla: "⏰", titulo: "Lembretes de vencimento", texto: "Receba avisos antes do vencimento das suas obrigações.", plano: "Básico e Essencial" },
  { sigla: "DASN", titulo: "Declaração anual (DASN-SIMEI)", texto: "A BoraMEI prepara e transmite a sua declaração anual.", plano: "Básico e Essencial" },
  { sigla: "IA", titulo: "Assistência por IA", texto: "Tire dúvidas da rotina do MEI, até 1.000 interações por mês.", plano: "Básico e Essencial" },
  { sigla: "NF", titulo: "Emissão de notas", texto: "Emita NFS-e, NF-e e CT-e. Exige certificado digital.", plano: "Essencial" },
  { sigla: "R$", titulo: "Painel financeiro", texto: "Envie as informações pelo WhatsApp e acompanhe tudo no painel.", plano: "Essencial" },
  { sigla: "🔑", titulo: "Certificado digital", texto: "Necessário para emitir notas. Exige CNH Digital. R$ 80,00/ano, cobrado à parte.", plano: "Contratação adicional" },
];

export default function Recursos() {
  return (
    <section id="recursos" className={SECAO_TINT}>
      <div className={CONTEUDO}>
        <div className={INTRO}>
          <span className={EYEBROW}>Recursos</span>
          <h2 className={H2}>Recursos para o dia a dia do MEI</h2>
          <p className={`mt-3 text-lg ${TEXTO}`}>
            Da organização dos vencimentos à emissão de notas, conheça os recursos da BoraMEI e escolha a assinatura que faz sentido para sua rotina.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {RECURSOS.map((r) => (
            <article key={r.titulo} className={`${TILE} flex flex-col`}>
              <span className={`${NUM_VERDE} self-start`} aria-hidden>{r.sigla}</span>
              <h3 className="mt-4 mb-2 text-lg font-bold text-[#201333]">{r.titulo}</h3>
              <p className={`text-sm flex-grow ${TEXTO}`}>{r.texto}</p>
              <p className="mt-4 text-xs font-bold uppercase tracking-wider text-brand-purple">{r.plano}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
