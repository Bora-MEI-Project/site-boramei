import type { Metadata } from "next";
import Link from "next/link";
import TermosContent from "@/components/TermosContent";

export const metadata: Metadata = { title: "Termos de Uso | BoraMEI" };

export default function TermosPage() {
  return (
    <main className="max-w-3xl mx-auto px-6 py-12 text-gray-700">
      <Link href="/" className="text-brand-purple font-semibold">← Voltar ao início</Link>
      <h1 className="mt-6 mb-6 text-3xl font-bold text-gray-900">Termos de Uso</h1>
      <div className="space-y-3 text-sm leading-relaxed">
        <TermosContent />
      </div>
    </main>
  );
}
