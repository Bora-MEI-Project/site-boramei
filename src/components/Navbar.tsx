import Link from "next/link";
import { WHATSAPP_LINK } from "@/lib/contato";

const LINKS = [
  { href: "#como-funciona", label: "Como funciona" },
  { href: "#recursos", label: "Recursos" },
  { href: "#planos", label: "Planos" },
  { href: "#duvidas", label: "Dúvidas" },
];

export default function Navbar() {
  return (
    <header className="sticky top-0 z-50 w-full bg-white/80 backdrop-blur-md border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-3">
        <a href="#inicio" className="flex items-center shrink-0">
          {/* no celular só o ícone, para caber "Área do cliente" e o botão principal */}
          <img src="/logo-bm.svg" alt="BoraMEI" width={40} height={40} className="h-9 w-auto sm:hidden" />
          <img src="/logo-com-nome.svg" alt="BoraMEI" width={150} height={48} className="hidden sm:block h-12 w-auto" />
        </a>

        <nav aria-label="Principal" className="hidden md:flex items-center gap-8">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="text-gray-600 hover:text-brand-purple font-medium transition-colors">
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Área do cliente separada do caminho de contratação */}
          <Link
            href="/login"
            className="text-brand-purple hover:bg-brand-purple/10 font-bold px-3 sm:px-5 py-2.5 rounded-full text-sm sm:text-base transition-all duration-200 active:scale-95 cursor-pointer"
          >
            Área do cliente
          </Link>
          <a
            href={WHATSAPP_LINK}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-brand-purple hover:bg-opacity-90 text-white font-bold px-4 sm:px-7 py-2.5 rounded-full text-sm sm:text-base transition-all duration-200 active:scale-95 shadow-md shadow-purple-100 cursor-pointer whitespace-nowrap"
          >
            Conhecer a BoraMEI
          </a>
        </div>
      </div>
    </header>
  );
}
