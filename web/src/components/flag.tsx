import { DE, FR, RO, TR } from "country-flag-icons/react/3x2";

import { useTranslations } from "next-intl";

import { territoryName } from "@/lib/i18n";

/**
 * SVG country flags (country-flag-icons, 3:2), never emoji. Named imports keep the bundle to the
 * flags the app uses: add a territory here when the data adds one. Unknown codes get a neutral badge.
 */
const FLAGS = { RO, DE, TR, FR } as const;

const SIZES = { xs: "h-2.5", sm: "h-3", md: "h-3.5", lg: "h-4" } as const;

export function Flag({
  code,
  size = "sm",
  className = "",
  decorative = false,
}: {
  code: string;
  size?: keyof typeof SIZES;
  className?: string;
  /** true when the country name is already written next to the flag */
  decorative?: boolean;
}) {
  const Svg = FLAGS[code as keyof typeof FLAGS];
  const t = useTranslations("territories");
  const name = territoryName(t, code);
  const box = `${SIZES[size]} aspect-[3/2] shrink-0 rounded-[1px] ring-1 ring-bone/15 ${className}`;

  if (!Svg) {
    return (
      <span
        className={`${box} inline-grid place-items-center bg-step-2 font-mono text-[0.5rem] leading-none text-gray`}
        aria-hidden={decorative || undefined}
        title={decorative ? undefined : name}
      >
        {code.slice(0, 2)}
      </span>
    );
  }
  return (
    <Svg
      className={`${box} inline-block w-auto align-[-0.125em]`}
      aria-hidden={decorative || undefined}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : name}
    />
  );
}

/** Flag + country name, the way every territory is shown in the app. */
export function Country({ code, size = "sm", className = "" }: { code: string; size?: keyof typeof SIZES; className?: string }) {
  const t = useTranslations("territories");
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${className}`}>
      <Flag code={code} size={size} decorative />
      {territoryName(t, code)}
    </span>
  );
}
