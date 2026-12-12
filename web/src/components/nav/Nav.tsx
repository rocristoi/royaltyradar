"use client";
// Bara de navigare din sticlă, fixă sus, peste pagină. E în layout.tsx, nu în fiecare pagină: dacă se remontează, animația nu se vede.
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense, useMemo, type ReactNode } from "react";

import { NavLink } from "@/lib/navigation";

import { JellyNav, type NavItem } from "./JellyNav";

const KEYS = [
  { key: "import", href: "/" },
  { key: "map", href: "/map" },
  { key: "issues", href: "/issues" },
  { key: "matches", href: "/matches" },
] as const;

/** A song, its document and the finish page belong to Issues. */
const sectionOf = (path: string) => {
  if (path === "/") return "import";
  if (/^\/(issues|songs|finish)(\/|$)/.test(path)) return "issues";
  return KEYS.find((it) => it.href !== "/" && (path === it.href || path.startsWith(it.href + "/")))?.key;
};

function NavView({ path, account }: { path: string; account: ReactNode }) {
  const t = useTranslations("nav");
  const items: NavItem[] = useMemo(() => KEYS.map((k) => ({ key: k.key, href: k.href, label: t(`tabs.${k.key}`) })), [t]);
  return (
    // The bar's place at the top of the page; the bar itself is fixed and stays on top while scrolling.
    <div className="h-[92px]">
      <div className="pointer-events-none fixed inset-x-0 top-[max(16px,var(--safe-top))] z-50 flex justify-center px-2">
        <header className="glass-nav pointer-events-auto flex h-[60px] items-center rounded-full pr-1 pl-2.5 [view-transition-name:rr-nav]">
          {/* The in-app mark (logo/rr-mark-mono.svg): all ink, as the brand sheet asks */}
          <NavLink
            href="/"
            aria-label={t("home")}
            className="grid size-10 shrink-0 place-items-center rounded-full transition-colors [@media(hover:hover)]:hover:bg-step-2"
          >
            <svg viewBox="0 0 240 240" className="size-[30px]" fill="#111110" aria-hidden="true">
              <path
                fillRule="evenodd"
                d="M40 100A80 80 0 1 1 158.44 170.16L174.14 185.86A20 20 0 0 1 145.86 214.14L105.86 174.14A20 20 0 0 1 120 140A40 40 0 1 0 80 100V200A20 20 0 0 1 40 200Z"
              />
              <path d="M100 100A20 20 0 1 1 140 100A20 20 0 1 1 100 100Z" />
            </svg>
          </NavLink>
          <JellyNav items={items} active={sectionOf(path)} label={t("sections")} sectionOf={sectionOf} />
          {account}
        </header>
      </div>
    </div>
  );
}

function NavLive({ account }: { account: ReactNode }) {
  return <NavView path={usePathname() ?? "/"} account={account} />;
}

/** The current route is runtime data: the bar renders once without it (prerendered shell), then with it. */
export function Nav({ account }: { account: ReactNode }) {
  return (
    <Suspense fallback={<NavView path="" account={account} />}>
      <NavLive account={account} />
    </Suspense>
  );
}
