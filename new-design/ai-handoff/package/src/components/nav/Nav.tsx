"use client";
// Bara de navigare din sticlă, fixă sus, peste pagină. Pune-o în layout.tsx, nu în fiecare pagină: dacă se remontează, animația nu se vede.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { JellyNav, type NavItem } from "./JellyNav";

const ITEMS: NavItem[] = [
  { label: "Import", href: "/" },
  { label: "Map", href: "/map" },
  { label: "Issues", href: "/issues" },
  { label: "AI matches", href: "/matches" },
];

/** Piesa, documentul și pagina finală țin de Issues. */
const sectionOf = (path: string) => {
  if (path === "/") return "Import";
  if (/^\/(issues|song|registration|finish)(\/|$)/.test(path)) return "Issues";
  return ITEMS.find((it) => it.href !== "/" && (path === it.href || path.startsWith(it.href + "/")))?.label;
};

export function Nav() {
  const path = usePathname();
  const active = sectionOf(path);
  return (
    // Locul barei la începutul paginii; bara însăși e fixă și rămâne sus la derulare.
    <div className="h-[92px]">
      <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center">
        <header className="glass-nav pointer-events-auto flex h-[60px] items-center rounded-full pr-1 pl-2.5">
          {/* Semnul din aplicație (logo/rr-mark-mono.svg): tot negru, cum cere foaia de brand */}
          <Link href="/" aria-label="Royalty Radar, go to Import" className="grid size-10 shrink-0 place-items-center rounded-full transition-colors hover:bg-[#F1F1EE]">
            <svg viewBox="0 0 240 240" className="size-[30px]" fill="#111110" aria-hidden="true">
              <path fillRule="evenodd" d="M40 100A80 80 0 1 1 158.44 170.16L174.14 185.86A20 20 0 0 1 145.86 214.14L105.86 174.14A20 20 0 0 1 120 140A40 40 0 1 0 80 100V200A20 20 0 0 1 40 200Z" />
              <path d="M100 100A20 20 0 1 1 140 100A20 20 0 1 1 100 100Z" />
            </svg>
          </Link>
          <JellyNav items={ITEMS} active={active} />
        </header>
      </div>
    </div>
  );
}
