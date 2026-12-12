import type messages from "../../messages/en.json";

/** Keys of the message groups that are looked up with data from the API (country codes, enums). */
export type TerritoryKey = keyof typeof messages.territories;
const TERRITORIES = new Set<string>(["RO", "DE", "TR", "FR"] satisfies TerritoryKey[]);

/** A country's name from its code; unknown codes are shown as they are. */
export function territoryName(t: (key: TerritoryKey) => string, code: string): string {
  return TERRITORIES.has(code) ? t(code as TerritoryKey) : code;
}
