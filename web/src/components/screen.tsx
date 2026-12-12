import { ViewTransition, type ReactNode } from "react";

const SLIDE = { tab: "tab-fade", "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" };

/**
 * A page's content. Tab links tag navigations "tab" (crossfade); links into a song "nav-forward" and
 * back out "nav-back" (slides). Refreshes and Suspense reveals don't animate. It lives in
 * each page, not the layout: layouts persist, so they never enter or exit.
 */
export function Screen({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter={SLIDE} exit={SLIDE} default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
