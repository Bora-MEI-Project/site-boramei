import Link from "next/link";
import { WHATSAPP_EXIBICAO, WHATSAPP_LINK } from "@/lib/contato";

const link = "text-sm text-gray-600 hover:text-brand-purple transition-colors";

export default function Footer() {
  return (
    <footer className="bg-brand-bgLight border-t border-gray-100 py-16 px-6 relative">
      <div className="absolute top-0 left-0 right-0 h-1 flex">
        <div className="w-1/2 bg-brand-purple"></div>
        <div className="w-1/2 bg-brand-green"></div>
      </div>
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-8">
        <div className="md:col-span-5 flex flex-col max-w-sm">
          <img src="/logo-com-nome.svg" alt="BoraMEI" width={125} height={40} className="h-10 w-auto mb-4 self-start" />
          <p className="text-gray-600 text-sm leading-relaxed mb-6">BoraMEI — Assistente inteligente para microempreendedores</p>
          <p className="text-gray-900 text-xs font-bold mb-2">BoraMEI é uma solução criada e mantida pela MN Software.</p>
          <address className="not-italic text-gray-600 text-xs leading-relaxed">
            MN SOFTWARE LTDA · CNPJ 47.187.762/0001-02<br />
            Av. Marechal Mascarenhas de Morais, 2885 · Imbiribeira · Recife/PE · CEP 51150-003<br />
            © 2026 MN Software. Todos os direitos reservados.
          </address>
        </div>

        <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
          <div>
            <h2 className="text-sm font-bold text-gray-900 mb-4">Produto</h2>
            <ul className="space-y-3">
              <li><a href="#como-funciona" className={link}>Como funciona</a></li>
              <li><a href="#recursos" className={link}>Recursos</a></li>
              <li><a href="#planos" className={link}>Planos</a></li>
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-bold text-gray-900 mb-4">Atendimento</h2>
            <ul className="space-y-3">
              <li><a href={WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className={link}>Contato</a></li>
              <li><Link href="/login" className={link}>Área do cliente</Link></li>
              <li className="text-sm text-gray-600">Suporte: {WHATSAPP_EXIBICAO} (seg. a sex., 9h às 17h)</li>
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-bold text-gray-900 mb-4">Legal</h2>
            <ul className="space-y-3">
              <li><Link href="/termos" className={link}>Termos de Uso</Link></li>
              <li><Link href="/privacidade" className={link}>Política de Privacidade</Link></li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
