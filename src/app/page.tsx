import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import Demonstracao from "@/components/Demonstracao";
import Features from "@/components/Features";
import HowItWorks from "@/components/HowItWorks";
import Recursos from "@/components/Recursos";
import Pricing from "@/components/Pricing";
import ParaQuem from "@/components/ParaQuem";
import About from "@/components/About";
import Suporte from "@/components/Suporte";
import Faq from "@/components/Faq";
import MeiInfo from "@/components/MeiInfo";
import ChamadaFinal from "@/components/ChamadaFinal";
import Footer from "@/components/Footer";

export const metadata: Metadata = { alternates: { canonical: "/" }, openGraph: { url: "/" } };

// Ordem da página do Manual de Implementação 02 (Hagile, 17/12/2026), seção 3.
export default function Home() {
  return (
    <div className="min-h-screen bg-brand-bgLight text-gray-900 antialiased font-sans">
      <Navbar />
      <main>
        <Hero />
        <Demonstracao />
        <Features />
        <HowItWorks />
        <Recursos />
        <Pricing />
        <ParaQuem />
        <About />
        <Suporte />
        <Faq />
        <MeiInfo />
        <ChamadaFinal />
      </main>
      <Footer />
    </div>
  );
}
