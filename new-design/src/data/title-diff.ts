// Potriviri: ce diferă între titlul din raport și cel din catalog. Majusculele nu contează.
// same = la fel; letter = literă greșită (diacritice), în chenar; extra = cuvinte în plus, pe fond gri.
export interface TitlePart { text: string; kind: "same" | "letter" | "extra" }

const plain = (s: string) => [...s].map((c) => c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()).join("");
const add = (out: TitlePart[], c: string, kind: TitlePart["kind"]) => {
  const last = out[out.length - 1];
  if (last && kind === "same" && last.kind === "same") last.text += c;
  else out.push({ text: c, kind });
};

/** [părțile titlului raportat, părțile titlului din catalog] */
export function compareTitles(reported: string, catalog: string): [TitlePart[], TitlePart[]] {
  const at = catalog ? plain(reported).indexOf(plain(catalog)) : -1;
  if (at < 0) return [[{ text: reported, kind: "same" }], [{ text: catalog, kind: "same" }]];
  const a: TitlePart[] = [], b: TitlePart[] = [];
  const before = reported.slice(0, at).trim(), after = reported.slice(at + catalog.length).trim();
  if (before) a.push({ text: before, kind: "extra" }, { text: " ", kind: "same" });
  [...catalog].forEach((c, i) => {
    const r = reported[at + i], kind = r.toLowerCase() === c.toLowerCase() ? "same" : "letter";
    add(a, r, kind);
    add(b, c, kind);
  });
  if (after) a.push({ text: " ", kind: "same" }, { text: after, kind: "extra" });
  return [a, b];
}
