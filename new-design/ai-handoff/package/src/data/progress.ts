// Cât s-a rezolvat: portocaliu = încă blocat, negru = gata de încasat. Aceleași reguli ca în design/screens.
import type { OwingCode } from "../components/globe/globe-engine";
import type { DocKind } from "./issue-docs";

export interface Owed { rank: number; country: OwingCode; amount: number; letter: DocKind }
/** Toate cele 30 de probleme; suma lor e TOTAL_BLOCKED. */
export const OWED: readonly Owed[] = [
  { rank: 1, country: "DE", amount: 9943, letter: "Registration request" },
  { rank: 2, country: "DE", amount: 7452, letter: "Registration request" },
  { rank: 3, country: "DE", amount: 4312, letter: "Correction request" },
  { rank: 4, country: "TR", amount: 3903, letter: "Registration request" },
  { rank: 5, country: "FR", amount: 3796, letter: "Registration request" },
  { rank: 6, country: "TR", amount: 3341, letter: "Registration request" },
  { rank: 7, country: "TR", amount: 1920, letter: "Registration request" },
  { rank: 8, country: "DE", amount: 1684, letter: "Registration request" },
  { rank: 9, country: "DE", amount: 1428, letter: "Correction request" },
  { rank: 10, country: "TR", amount: 934, letter: "Correction request" },
  { rank: 11, country: "DE", amount: 412, letter: "Correction request" },
  { rank: 12, country: "FR", amount: 388, letter: "Correction request" },
  { rank: 13, country: "FR", amount: 331, letter: "Correction request" },
  { rank: 14, country: "DE", amount: 318, letter: "Usage claim" },
  { rank: 15, country: "FR", amount: 276, letter: "Correction request" },
  { rank: 16, country: "DE", amount: 264, letter: "Usage claim" },
  { rank: 17, country: "FR", amount: 242, letter: "Correction request" },
  { rank: 18, country: "DE", amount: 221, letter: "Usage claim" },
  { rank: 19, country: "FR", amount: 207, letter: "Correction request" },
  { rank: 20, country: "FR", amount: 168, letter: "Usage claim" },
  { rank: 21, country: "DE", amount: 148, letter: "Usage claim" },
  { rank: 22, country: "FR", amount: 117, letter: "Usage claim" },
  { rank: 23, country: "TR", amount: 96, letter: "Correction request" },
  { rank: 24, country: "DE", amount: 86, letter: "Share confirmation" },
  { rank: 25, country: "TR", amount: 74, letter: "Correction request" },
  { rank: 26, country: "FR", amount: 69, letter: "Share confirmation" },
  { rank: 27, country: "TR", amount: 63, letter: "Usage claim" },
  { rank: 28, country: "TR", amount: 58, letter: "Usage claim" },
  { rank: 29, country: "TR", amount: 49, letter: "Usage claim" },
  { rank: 30, country: "TR", amount: 41, letter: "Share confirmation" },
];

/** Numerele problemelor marcate „Ready”. Se golește când se încarcă alte fișiere. */
export type Ready = Readonly<Record<number, boolean>>;
export const sum = (list: readonly Owed[]) => list.reduce((a, r) => a + r.amount, 0);
export const blocked = (ready: Ready, country?: OwingCode | null) => OWED.filter((r) => !ready[r.rank] && (!country || r.country === country));
export const claimable = (ready: Ready, country?: OwingCode | null) => OWED.filter((r) => ready[r.rank] && (!country || r.country === country));
/** Pentru <Globe done={doneShare(ready)} />: Germania, Turcia, Franța. */
export const doneShare = (ready: Ready): number[] => (["DE", "TR", "FR"] as const).map((c) => sum(claimable(ready, c)) / sum(OWED.filter((r) => r.country === c)));
/** „Fix next issue”: întâi țara din filtru, apoi următorul număr. undefined = toate sunt gata, butonul devine „Finish”. */
export const nextIssue = (rank: number, ready: Ready, country?: OwingCode | null): Owed | undefined => {
  const open = blocked(ready).filter((r) => r.rank !== rank), same = open.filter((r) => r.country === country), pool = same.length ? same : open;
  return pool.find((r) => r.rank > rank) ?? pool[0];
};
