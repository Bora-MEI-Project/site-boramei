import { WHATSAPP_LINK } from "@/lib/contato";
import { BTN, CONTEUDO, EYEBROW, H2, SECAO_BRANCA, TEXTO } from "./estilo";

// Só respostas confirmadas no manual (seção 1). Itens pendentes da seção 9 (fidelidade, dia da cobrança,
// limite de notas, IA 24h) não entram até a equipe confirmar.
const PERGUNTAS: [string, string][] = [
  ["O que é a BoraMEI?", "Um assistente inteligente para MEI, integrado ao WhatsApp. É um produto da MN Software."],
  ["É uma ferramenta do governo?", "Não. A BoraMEI é uma solução privada, com assinatura mensal. O uso não é obrigatório para manter um MEI."],
  ["Quanto custa?", "Básico: R$ 9,90/mês. Essencial: R$ 35,90/mês."],
  ["A mensalidade paga o DAS?", "Não. A BoraMEI gera a guia; o pagamento do tributo é feito por você."],
  ["A BoraMEI faz a declaração anual?", "Sim. A ferramenta prepara e transmite a sua DASN-SIMEI."],
  ["Quais notas posso emitir?", "No plano Essencial: NFS-e, NF-e e CT-e. É preciso ter certificado digital."],
  ["Como funciona o certificado digital?", "Ele é necessário para emitir notas. Exige CNH Digital, custa R$ 80,00, cobrados à parte da mensalidade, e é renovado todo ano."],
  ["O painel financeiro lança os dados sozinho?", "Você envia as informações pelo WhatsApp e acompanha tudo no painel, que é só de visualização."],
  ["Existe limite de uso da IA?", "Sim, até 1.000 interações por mês, nos dois planos. O que passar disso é cobrado à parte."],
  ["Como faço o pagamento?", "Por Pix ou cartão de crédito. A cobrança é feita pela MN Software."],
  ["Como cancelo?", "Pela própria plataforma."],
  ["Preciso baixar outro aplicativo?", "Não para o dia a dia: tudo acontece no WhatsApp."],
  ["Existe atendimento humano?", "Sim, de segunda a sexta, das 9h às 17h."],
  ["A ferramenta substitui o contador?", "Não. A BoraMEI facilita tarefas da rotina do MEI; situações específicas podem exigir orientação de um profissional."],
  ["Por que contratar se há serviços gratuitos?", "Pela praticidade de resolver pelo WhatsApp, com lembretes e os recursos do seu plano."],
];

export default function Faq() {
  return (
    <section id="duvidas" className={SECAO_BRANCA}>
      <div className={`${CONTEUDO} grid grid-cols-1 gap-10 md:grid-cols-[0.85fr_1.15fr] md:gap-12`}>
        <div>
          <span className={EYEBROW}>Perguntas frequentes</span>
          <h2 className={H2}>Quer entender melhor antes de começar?</h2>
          <p className={`mt-4 mb-6 ${TEXTO}`}>Tire as dúvidas mais comuns sobre a ferramenta, a assinatura e os próximos passos.</p>
          <a href={WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className={BTN}>Falar com a BoraMEI</a>
        </div>

        <div className="divide-y divide-[#e3dbe9] border-y border-[#e3dbe9]">
          {PERGUNTAS.map(([p, r]) => (
            <details key={p} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold text-[#201333] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-purple rounded">
                {p}
                <span aria-hidden className="text-brand-purple text-xl transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className={`mt-2 text-sm ${TEXTO}`}>{r}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
