/**
 * Haptic feedback, the way the platform offers it.
 *
 * - Android / Chromium: the Vibration API, with short patterns that feel like taps, not buzzes.
 * - iOS Safari 18+: no Vibration API, but toggling an `<input type="checkbox" switch>` through its
 *   `<label>` plays the system selection haptic. We keep one hidden switch and click its label.
 * - Elsewhere, or with reduced motion: nothing.
 *
 * Call these from a user gesture (click, pointerup, change): browsers ignore haptics outside one.
 */

type Kind = "tap" | "select" | "success" | "warning";

const PATTERNS: Record<Kind, number | number[]> = {
  tap: 8,
  select: 5,
  success: [10, 60, 18],
  warning: [24, 50, 24, 50, 24],
};
/** iOS has one haptic; repeat it for the patterns that need more than a tick. */
const IOS_TICKS: Record<Kind, number> = { tap: 1, select: 1, success: 2, warning: 3 };

let label: HTMLLabelElement | null = null;

function iosSwitch(): HTMLLabelElement | null {
  if (label?.isConnected) return label;
  if (typeof document === "undefined") return null;
  const input = document.createElement("input");
  input.type = "checkbox";
  input.setAttribute("switch", "");
  input.id = "rr-haptic";
  input.tabIndex = -1;
  input.setAttribute("aria-hidden", "true");
  label = document.createElement("label");
  label.htmlFor = input.id;
  label.setAttribute("aria-hidden", "true");
  label.style.cssText = "position:fixed;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;left:-9px;top:-9px";
  label.appendChild(input);
  document.body.appendChild(label);
  return label;
}

function reduced() {
  return typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isIOS() {
  if (typeof navigator === "undefined") return false;
  return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function haptic(kind: Kind = "tap") {
  if (typeof window === "undefined" || reduced()) return;
  try {
    if ("vibrate" in navigator && typeof navigator.vibrate === "function" && !isIOS()) {
      navigator.vibrate(PATTERNS[kind]);
      return;
    }
    if (isIOS()) {
      const el = iosSwitch();
      if (!el) return;
      for (let i = 0; i < IOS_TICKS[kind]; i++) {
        if (i === 0) el.click();
        else setTimeout(() => el.click(), i * 90);
      }
    }
  } catch {
    // Haptics are a nicety: never let them break an action.
  }
}
