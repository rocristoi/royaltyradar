import { ViewTransition, type ReactNode } from "react";

const SLIDE = { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" };

/**
 * A page's content. Tab links tag navigations "nav-forward" or "nav-back" (by tab order), so the
 * screen slides the way the user moved; refreshes and Suspense reveals don't animate. It lives in
 * each page, not the layout: layouts persist, so they never enter or exit.
 */
export function Screen({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter={SLIDE} exit={SLIDE} default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
