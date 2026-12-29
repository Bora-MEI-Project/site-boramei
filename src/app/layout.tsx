import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const TITULO = "BoraMEI | Assistente de IA para MEI no WhatsApp";
const DESCRICAO =
  "Simplifique a rotina do seu MEI pelo WhatsApp. Gere guias DAS, receba lembretes e faça a declaração anual. Planos a partir de R$ 9,90 por mês.";

export const metadata: Metadata = {
  metadataBase: new URL("https://boramei.cloud"),
  title: TITULO,
  description: DESCRICAO,
  openGraph: { title: TITULO, description: DESCRICAO, siteName: "BoraMEI", locale: "pt_BR", type: "website", images: ["/logo-slogan.png"] },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      // Extensões do navegador (modo escuro, tradutor...) injetam atributos no
      // <html> antes do React hidratar — ex.: style="filter: none". Isso só
      // silencia diferenças de atributo nesta tag, não no resto da página.
      suppressHydrationWarning
      className={`scroll-smooth ${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
