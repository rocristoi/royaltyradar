/**
 * A chevron that sits in text like a glyph, used instead of the ← / → characters.
 *
 * Size and position follow the text around it, so it needs no size class:
 * - The box is 1em, and the stroke reaches about cap height. Its weight (~0.11em) matches medium text.
 * - vertical-align: -0.125em puts its middle on the middle of the capitals when it sits inline.
 *   In an items-center flex row (.btn-text, .btn-main…) it is centred on the line box, which lands
 *   in the same place.
 */
const ROTATE = { left: 0, right: 180, up: 90, down: 270 } as const;

export function Chevron({ dir = "right", className = "" }: { dir?: keyof typeof ROTATE; className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
      className={`inline-block shrink-0 ${className}`}
      style={{ width: "1em", height: "1em", verticalAlign: "-0.125em", transform: `rotate(${ROTATE[dir]}deg)` }}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M10 3.5 5.5 8 10 12.5" />
    </svg>
  );
}
