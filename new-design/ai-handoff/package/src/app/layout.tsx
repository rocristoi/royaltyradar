// src/app/layout.tsx
import { Archivo } from "next/font/google";
import { Toast } from "../components/toast/Toast";
import "./globals.css";

// Archivo variabil, cu axa de lățime (62% la 125%)
const archivo = Archivo({
  subsets: ["latin", "latin-ext"],
  axes: ["wdth"],
  variable: "--font-archivo",
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={archivo.variable}>
      <body className="bg-white font-sans text-ink antialiased">{children}<Toast /></body>
    </html>
  );
}

// Exemple
// <span className="font-display text-money tabular-nums text-[168px]">€42,341</span>
// <button className="glass-button rounded-full h-[54px] px-7">Fix this</button>
// <span className="readout">Assumed rate per stream</span>
