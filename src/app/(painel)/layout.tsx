import { redirect } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import { getSessaoAtual } from "@/lib/dal";
import { acessoPausado, buscarAssinaturaCliente } from "@/lib/assinaturaCliente";

// Acesso pausado (teste encerrado ou mensalidade não paga): a área do cliente fica só com a tela
// de pagamento, /assinatura (grupo (conta), fora deste layout), igual ao Bora no WhatsApp.
export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const sessao = await getSessaoAtual();
  if (sessao && acessoPausado(await buscarAssinaturaCliente(sessao.usuarioId))) redirect("/assinatura");

  return (
    <div className="flex min-h-screen bg-brand-bgLight">
      <Sidebar />
      <div className="min-w-0 flex-1 text-[#111827]">{children}</div>
    </div>
  );
}
