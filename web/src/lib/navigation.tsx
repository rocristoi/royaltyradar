"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useLayoutEffect, type ComponentProps } from "react";

import { haptic } from "@/lib/native/haptics";

/**
 * Page changes, as in the design (new-design/design/screens/Nav.dc.html, "Mișcare" 8): the new page slides in
 * from the right and pushes the old one left (back: the other way), the nav stays, one globe moves between
 * its places. Before the change, "rr:navigate" tells the globe to note where it stands (Globe.tsx).
 */

export type Page = "import" | "map" | "issues" | "song" | "songs" | "finish" | "matches" | "other";

/** The flow's order: a page later in the flow comes in from the right. */
const ORDER: Record<Page, number> = { import: 0, map: 1, issues: 2, song: 3, songs: 3, finish: 4, matches: 5, other: 6 };

export function pageOf(path: string): Page {
  if (path === "/") return "import";
  if (path.startsWith("/map")) return "map";
  if (path.startsWith("/issues")) return "issues";
  if (path.startsWith("/songs/")) return "song";
  if (path.startsWith("/songs")) return "songs";
  if (path.startsWith("/finish")) return "finish";
  if (path.startsWith("/matches")) return "matches";
  return "other";
}

/*
 * The running transition waits until the new page is really on screen, at most 2.5 s: the browser takes its
 * picture of the new page then. Pages with a screen component (they stream their data in) say so themselves
 * (useScreenReady); for the others, the new URL is enough (RouteWatcher).
 */
let settle: (() => void) | null = null;
let expecting: Page | null = null;
const SCREENS = new Set<Page>(["import", "map", "issues", "song", "finish", "matches"]);

/** Called by each screen once it has rendered with its data, so the page slide shows it (not its loader). */
export function useScreenReady() {
  useLayoutEffect(() => {
    settle?.();
  }, []);
}

/* Song page to song page ("Fix next issue"): the two documents carry side a and b, so the old one leaves left. */
let side: "a" | "b" = "a";
export const songSide = () => side;

type ViewTransitionDocument = Document & { startViewTransition?: (cb: () => Promise<void>) => { finished: Promise<void> } };

export function useGo() {
  const router = useRouter();
  return useCallback(
    (href: string, { replace = false }: { replace?: boolean } = {}) => {
      const target = new URL(href, location.href);
      const from = pageOf(location.pathname);
      const to = pageOf(target.pathname);
      const change = () => (replace ? router.replace(href) : router.push(href));
      window.dispatchEvent(new CustomEvent("rr:navigate", { detail: { from, to } }));

      const doc = document as ViewTransitionDocument;
      const same = target.pathname === location.pathname && target.search === location.search;
      if (!doc.startViewTransition || same || matchMedia("(prefers-reduced-motion: reduce)").matches) {
        change();
        return;
      }
      const root = document.documentElement;
      root.classList.toggle("rr-back", ORDER[from] > ORDER[to]);
      root.dataset.rrTo = to;
      root.classList.remove("rr-swap-a", "rr-swap-b");
      if (from === "song" && to === "song") {
        side = side === "a" ? "b" : "a";
        root.classList.add(`rr-swap-${side}`);
      }
      expecting = to;
      const t = doc.startViewTransition(
        () =>
          new Promise<void>((resolve) => {
            const timer = window.setTimeout(() => {
              settle = null;
              expecting = null;
              resolve();
            }, 2500);
            // No requestAnimationFrame here: the browser pauses frames while it waits for this update.
            settle = () => {
              window.clearTimeout(timer);
              settle = null;
              expecting = null;
              resolve();
            };
            change();
          }),
      );
      t.finished.finally(() => {
        root.classList.remove("rr-swap-a", "rr-swap-b");
        delete root.dataset.rrTo;
      });
    },
    [router],
  );
}

function Watcher() {
  const path = usePathname();
  const search = useSearchParams();
  useEffect(() => {
    if (!expecting || !SCREENS.has(expecting)) settle?.();
  }, [path, search]);
  return null;
}

/** Lets a running page transition end once the new route has rendered. Mounted once, in the layout. */
export function RouteWatcher() {
  return (
    <Suspense fallback={null}>
      <Watcher />
    </Suspense>
  );
}

/** next/link that changes the page with the slide. New tab, new window and modified clicks behave as usual. */
export function NavLink({ href, onClick, ...rest }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const go = useGo();
  return (
    <Link
      href={href}
      {...rest}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        haptic("select");
        go(href);
      }}
    />
  );
}
