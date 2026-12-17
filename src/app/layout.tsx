import type { Metadata } from "next";
import { Anton, Archivo } from "next/font/google";
import "./globals.css";

const anton = Anton({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-anton",
  display: "swap",
});

const archivo = Archivo({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-archivo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SUBVERSO ROOF | Ingressos e Transporte Oficial",
  description:
    "Plataforma oficial de ingressos e transporte da SUBVERSO ROOF. Eventos de funk, festas e DJs com compra via PIX e ingresso com QR Code.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${anton.variable} ${archivo.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-black text-white selection:bg-[#E10600] selection:text-white">
        {children}
      </body>
    </html>
  );
}
