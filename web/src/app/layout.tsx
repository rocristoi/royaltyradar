import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";

import { Nav, NavLinks } from "@/components/nav";

import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin", "latin-ext"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Royalty Radar", template: "%s · Royalty Radar" },
  description: "Găsește banii blocați ai autorilor, pe fiecare țară, și generează corecturile.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ro" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans md:flex-row">
        {/* Static background glow: CSS gradients, painted once (the WebGL aurora redrew every frame). */}
        <div
          aria-hidden
          className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[420px]"
          style={{
            background:
              "radial-gradient(60% 90% at 22% 0%, rgba(23,87,172,0.32), transparent 70%), radial-gradient(45% 80% at 85% 0%, rgba(229,72,77,0.16), transparent 70%)",
          }}
        />
        <aside className="border-b border-border bg-surface md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:border-r md:border-b-0">
          <div className="flex items-center gap-4 overflow-x-auto px-4 py-3 md:flex-col md:items-stretch md:gap-6 md:px-3 md:py-5">
            <Link href="/" className="flex items-center gap-2.5 px-3 font-semibold tracking-tight">
              <RadarMark />
              Royalty Radar
            </Link>
            <nav aria-label="Principal">
              <Suspense fallback={<NavLinks pathname={null} />}>
                <Nav />
              </Suspense>
            </nav>
          </div>
        </aside>
        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 md:px-10 md:py-10">{children}</main>
      </body>
    </html>
  );
}

function RadarMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="10" stroke="var(--accent)" strokeOpacity="0.35" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="5.5" stroke="var(--accent)" strokeOpacity="0.6" strokeWidth="1.5" />
      <path d="M12 12 L19 5" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="12" cy="12" r="1.8" fill="var(--accent)" />
    </svg>
  );
}
