import Sidebar from "@/components/Sidebar";

// Grupo separado do (painel): a tela "Minha assinatura" fica de fora do bloqueio de quem está com o
// acesso pausado (o layout do (painel) manda essas pessoas para cá).
export default function ContaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-brand-bgLight">
      <Sidebar />
      <div className="min-w-0 flex-1 text-[#111827]">{children}</div>
    </div>
  );
}
