import type { Metadata } from "next";
import Link from "next/link";
import PrivacidadeContent from "@/components/PrivacidadeContent";

export const metadata: Metadata = { title: "Política de Privacidade | BoraMEI" };

export default function PrivacidadePage() {
  return (
    <main className="max-w-3xl mx-auto px-6 py-12 text-gray-700">
      <Link href="/" className="text-brand-purple font-semibold">← Voltar ao início</Link>
      <h1 className="mt-6 mb-6 text-3xl font-bold text-gray-900">Política de Privacidade</h1>
      <div className="space-y-3 text-sm leading-relaxed">
        <PrivacidadeContent />
      </div>
    </main>
  );
}
