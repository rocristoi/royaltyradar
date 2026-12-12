"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense, type ReactNode } from "react";

import { TabIcon, tabIndex, TABS } from "@/components/chrome/nav-items";
import { haptic } from "@/lib/native/haptics";
import { useInstallPrompt } from "@/lib/native/install";

function Wordmark() {
  const t = useTranslations("meta");
  return (
    <Link href="/" onClick={() => haptic("select")} className="press font-display text-[22px] leading-none tracking-normal md:text-[24px]">
      {t("appName")}
    </Link>
  );
}

function InstallButton() {
  const { available, install } = useInstallPrompt();
  const t = useTranslations("nav");
  if (!available) return null;
  return (
    <button
      type="button"
      onClick={() => {
        haptic("tap");
        void install();
      }}
      className="press inline-flex h-9 items-center rounded-full border border-line-strong px-3.5 font-label text-[12px] text-bone"
    >
      {t("install")}
    </button>
  );
}

/*
 * The current route is runtime data: each bar renders once without it (prerendered shell),
 * then streams in with it. Next requires the Suspense boundary for usePathname on dynamic routes.
 */
export function TopNav({ account }: { account: ReactNode }) {
  return (
    <Suspense fallback={<TopNavView pathname="" account={account} />}>
      <TopNavLive account={account} />
    </Suspense>
  );
}
function TopNavLive({ account }: { account: ReactNode }) {
  return <TopNavView pathname={usePathname() ?? "/"} account={account} />;
}

export function MobileBar({ account }: { account: ReactNode }) {
  return (
    <Suspense fallback={<MobileBarView pathname="" account={account} />}>
      <MobileBarLive account={account} />
    </Suspense>
  );
}
function MobileBarLive({ account }: { account: ReactNode }) {
  return <MobileBarView pathname={usePathname() ?? "/"} account={account} />;
}

export function TabBar() {
  return (
    <Suspense fallback={<TabBarView pathname="" />}>
      <TabBarLive />
    </Suspense>
  );
}
function TabBarLive() {
  return <TabBarView pathname={usePathname() ?? "/"} />;
}

/** Switching tabs crossfades, like a native tab bar; tapping the current tab does nothing. */
function direction(pathname: string, href: string) {
  const from = tabIndex(pathname);
  const to = TABS.findIndex((t) => t.href === href);
  if (from === to) return undefined;
  return ["tab"];
}

/** Desktop: a floating glass bar. The page scrolls under it. */
function TopNavView({ pathname, account }: { pathname: string; account: ReactNode }) {
  const t = useTranslations("nav");
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-40 hidden px-12 pt-5 md:block">
      <header className="glass-bar vt-top-nav pointer-events-auto mx-auto flex min-h-[60px] max-w-[1344px] items-center justify-between gap-6 rounded-full py-2 pr-2.5 pl-6">
        <Wordmark />
        <nav aria-label={t("sections")} className="flex items-center gap-0.5">
          {TABS.map((tab) => {
            const on = tab.match(pathname);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                transitionTypes={direction(pathname, tab.href)}
                aria-current={on ? "page" : undefined}
                onClick={() => haptic("select")}
                className={`press inline-flex h-10 items-center rounded-full px-4 font-label text-[14px] tracking-[0.04em] ${
                  on ? "bg-bone/12 text-bone" : "text-gray hover:text-bone"
                }`}
              >
                {t(`tabs.${tab.key}`)}
              </Link>
            );
          })}
        </nav>
        <div className="flex min-w-[120px] items-center justify-end gap-3">
          <InstallButton />
          {account}
        </div>
      </header>
    </div>
  );
}

/** Phones: a slim top bar (wordmark, or back on a song) under the status bar. */
function MobileBarView({ pathname, account }: { pathname: string; account: ReactNode }) {
  const router = useRouter();
  const t = useTranslations("nav");
  const nested = pathname.startsWith("/songs/");
  return (
    <header className="glass-bar vt-top-bar sticky top-0 z-40 border-x-0! border-t-0! pt-(--safe-top) md:hidden">
      <div className="flex h-12 items-center justify-between gap-3 pr-[max(1.25rem,var(--safe-right))] pl-[max(1.25rem,var(--safe-left))]">
        {nested ? (
          <button
            type="button"
            onClick={() => {
              haptic("select");
              if (window.history.length > 1) router.back();
              else router.push("/issues");
            }}
            className="press -ml-2 inline-flex h-11 items-center gap-1 pr-2 text-[15px] font-semibold"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="m15 5-7 7 7 7" />
            </svg>
            {t("back")}
          </button>
        ) : (
          <Wordmark />
        )}
        <div className="flex items-center gap-2.5">
          <InstallButton />
          {account}
        </div>
      </div>
    </header>
  );
}

/** Phones: the bottom tab bar, above the home indicator. */
function TabBarView({ pathname }: { pathname: string }) {
  const t = useTranslations("nav");
  return (
    <nav
      aria-label={t("sections")}
      className="glass-bar vt-tab-bar fixed inset-x-0 bottom-0 z-40 border-x-0! border-b-0! pb-(--safe-bottom) md:hidden"
    >
      <ul className="m-0 grid h-(--rr-tab-h) list-none grid-cols-4 p-0 px-[var(--safe-left)]">
        {TABS.map((tab) => {
          const on = tab.match(pathname);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                transitionTypes={direction(pathname, tab.href)}
                aria-current={on ? "page" : undefined}
                onClick={() => haptic("select")}
                className={`press flex h-full flex-col items-center justify-center gap-0.5 ${on ? "text-bone" : "text-gray"}`}
              >
                <TabIcon>{tab.icon}</TabIcon>
                <span className="font-label text-[10px] tracking-[0.05em]">{t(`tabsShort.${tab.key}`)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
