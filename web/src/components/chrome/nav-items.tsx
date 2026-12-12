import type { ReactNode } from "react";

/** The four tabs, in the design's order: the flow goes Import → Map → Issues; AI Matches explains the links. */
export type TabKey = "import" | "map" | "issues" | "matches";

/** Labels live in messages/en.json: nav.tabs.<key> and nav.tabsShort.<key>. */
export const TABS: { key: TabKey; href: string; match: (p: string) => boolean; icon: ReactNode }[] = [
  {
    href: "/import",
    key: "import",
    match: (p) => p.startsWith("/import"),
    icon: (
      <path d="M12 3.5v11m0 0-4-4m4 4 4-4M4.5 14.5v4a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-4" />
    ),
  },
  {
    href: "/",
    key: "map",
    match: (p) => p === "/",
    icon: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.1 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.1-3.6-8.5s1.2-6.2 3.6-8.5Z" />
      </>
    ),
  },
  {
    href: "/issues",
    key: "issues",
    match: (p) => p.startsWith("/issues") || p.startsWith("/songs"),
    icon: <path d="M9 6.5h11M9 12h11M9 17.5h11M4 5.2 5.6 8H2.4ZM4 10.4l1.6 1.6L4 13.6 2.4 12ZM4 16.1a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 0 1 0-2.8Z" />,
  },
  {
    href: "/matches",
    key: "matches",
    match: (p) => p.startsWith("/matches"),
    icon: <path d="M4 7h6.5a3 3 0 0 1 3 3v4a3 3 0 0 0 3 3H20M4 17h3.5M16.5 7H20M17 4l3 3-3 3M17 14l3 3-3 3" />,
  },
];

export function TabIcon({ children }: { children: ReactNode }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}

export function tabIndex(pathname: string) {
  return TABS.findIndex((t) => t.match(pathname));
}
