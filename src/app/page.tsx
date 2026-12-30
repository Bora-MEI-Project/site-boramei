import type { Metadata } from "next";
import Script from "next/script";
import { WHATSAPP_LINK } from "@/lib/contato";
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
      {/* Barra fixa no celular com a chamada principal (proposta visual Hagile) */}
      <div className="md:hidden sticky bottom-0 z-40 border-t border-gray-200 bg-white px-4 pt-2 pb-3">
        <a href={WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className="flex w-full justify-center rounded-full bg-brand-purple py-3.5 font-bold text-white active:scale-95 cursor-pointer">
          Conhecer a BoraMEI
        </a>
      </div>
      {/* Pixel da Meta só na página pública (anúncios caem aqui); painel e admin ficam de fora. */}
      <Script id="meta-pixel" strategy="afterInteractive">
        {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','1481258100784174');fbq('track','PageView');`}
      </Script>
      <noscript>
        <img height="1" width="1" style={{ display: "none" }} alt="" src="https://www.facebook.com/tr?id=1481258100784174&ev=PageView&noscript=1" />
      </noscript>
    </div>
  );
}
