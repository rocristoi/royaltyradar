"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export const NAV = [
  { href: "/", label: "Harta", step: "①" },
  { href: "/issues", label: "Top probleme", step: "②" },
  { href: "/songs", label: "Piese", step: "③" },
  { href: "/matches", label: "Potriviri AI", step: "" },
  { href: "/import", label: "Import date", step: "" },
] as const;

function isActive(href: string, pathname: string | null) {
  if (!pathname) return false;
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function NavLinks({ pathname }: { pathname: string | null }) {
  return (
    <ul className="flex gap-1 md:flex-col">
      {NAV.map((item) => {
        const active = isActive(item.href, pathname);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
                active ? "bg-surface-2 text-text" : "text-muted hover:bg-surface-2/60 hover:text-text"
              }`}
            >
              <span className="w-4 text-center text-xs text-muted">{item.step}</span>
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function Nav() {
  return <NavLinks pathname={usePathname()} />;
}
