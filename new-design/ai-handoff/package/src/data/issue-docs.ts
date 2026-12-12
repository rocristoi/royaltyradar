// Documentul fiecărei probleme, în afară de nr. 3 (are TRACK_DETAIL și CORRECTION_DOC în demo.ts).
// Generat din catalog.csv și registrations.csv; aceleași valori ca în design/screens/Inregistrare.dc.html.
import type { CountryCode, Severity } from "./demo";

export type DocKind = "Registration request" | "Correction request" | "Usage claim" | "Share confirmation";
export interface IssueDoc {
  rank: number; kind: DocKind; severity: Severity; title: string; artist: string; isrc: string; iswc: string;
  country: CountryCode; org: string; streams: string; rate: string; ref: string; to: string; subject: string;
  /** Cardul din stânga: titlu, explicație, [câmp, în catalog, dincolo], numele coloanei a treia. */
  head: string; note: string; diff: string[][]; comparedWith: string;
  issue: string; request: string; ready: string;
  writers: { name: string; ipi: string; share: string }[];
  /** Valorile corectate, scrise bold în document. */
  marked: string[];
}

export const ISSUE_DOCS: IssueDoc[] = [
 {
  "rank": 1,
  "title": "Hollow Skyline",
  "artist": "DJ Orvan",
  "isrc": "ROM3D2252297",
  "iswc": "T-721.218.382-5",
  "org": "GEMA",
  "streams": "2,485,800",
  "rate": "€0.004",
  "writers": [
   {
    "name": "Ilinca Sârbulescu",
    "ipi": "00249827706",
    "share": "100%"
   }
  ],
  "diff": [],
  "marked": [],
  "kind": "Registration request",
  "to": "GEMA, Work Registration",
  "subject": "Unregistered work: Hollow Skyline (DJ Orvan)",
  "head": "Nothing to compare",
  "note": "There is nothing to compare when a song is not registered. Royalty Radar goes straight to the registration request, filled in from your catalog and ready to send.",
  "issue": "This work is not registered with GEMA. It received 2,485,800 streams in Germany in the reported period (Jul–Sep 2026), and the related royalties cannot be distributed until the work is registered.",
  "request": "Please register the work with the details above and allocate the royalties held for the streams reported in Germany.",
  "ready": "Ready to send to GEMA",
  "ref": "RR-DE-0001",
  "severity": "critical",
  "country": "DE",
  "comparedWith": "At GEMA"
 },
 {
  "rank": 2,
  "title": "Oglinzi Fără Ramă",
  "artist": "Kaio Brandt",
  "isrc": "ROM3D2287685",
  "iswc": "T-521.209.849-3",
  "org": "GEMA",
  "streams": "1,862,921",
  "rate": "€0.004",
  "writers": [
   {
    "name": "Radu Pâslaru",
    "ipi": "00395310485",
    "share": "70%"
   },
   {
    "name": "Tudor Belcin",
    "ipi": "00642621108",
    "share": "30%"
   }
  ],
  "diff": [],
  "marked": [],
  "kind": "Registration request",
  "to": "GEMA, Work Registration",
  "subject": "Unregistered work: Oglinzi Fără Ramă (Kaio Brandt)",
  "head": "Nothing to compare",
  "note": "There is nothing to compare when a song is not registered. Royalty Radar goes straight to the registration request, filled in from your catalog and ready to send.",
  "issue": "This work is not registered with GEMA. It received 1,862,921 streams in Germany in the reported period (Jul–Sep 2026), and the related royalties cannot be distributed until the work is registered.",
  "request": "Please register the work with the details above and allocate the royalties held for the streams reported in Germany.",
  "ready": "Ready to send to GEMA",
  "ref": "RR-DE-0002",
  "severity": "critical",
  "country": "DE",
  "comparedWith": "At GEMA"
 },
 {
  "rank": 4,
  "title": "Dansez Cu Umbra Ta",
  "artist": "DJ Orvan",
  "isrc": "ROA7K1992779",
  "iswc": "T-677.641.645-0",
  "org": "MESAM",
  "streams": "2,602,147",
  "rate": "€0.0015",
  "writers": [
   {
    "name": "Radu Pâslaru",
    "ipi": "00395310485",
    "share": "100%"
   }
  ],
  "diff": [],
  "marked": [],
  "kind": "Registration request",
  "to": "MESAM, Work Registration",
  "subject": "Unregistered work: Dansez Cu Umbra Ta (DJ Orvan)",
  "head": "Nothing to compare",
  "note": "There is nothing to compare when a song is not registered. Royalty Radar goes straight to the registration request, filled in from your catalog and ready to send.",
  "issue": "This work is not registered with MESAM. It received 2,602,147 streams in Turkey in the reported period (Jul–Sep 2026), and the related royalties cannot be distributed until the work is registered.",
  "request": "Please register the work with the details above and allocate the royalties held for the streams reported in Turkey.",
  "ready": "Ready to send to MESAM",
  "ref": "RR-TR-0004",
  "severity": "critical",
  "country": "TR",
  "comparedWith": "At MESAM"
 },
 {
  "rank": 5,
  "title": "Dor De Tine În Pixeli",
  "artist": "Elian Dorcas, Fluxo",
  "isrc": "ROB2Q2161994",
  "iswc": "T-867.043.303-6",
  "org": "SACEM",
  "streams": "1,084,467",
  "rate": "€0.0035",
  "writers": [
   {
    "name": "Darius Vârlan",
    "ipi": "00826600539",
    "share": "100%"
   }
  ],
  "diff": [],
  "marked": [],
  "kind": "Registration request",
  "to": "SACEM, Work Registration",
  "subject": "Unregistered work: Dor De Tine În Pixeli (Elian Dorcas, Fluxo)",
  "head": "Nothing to compare",
  "note": "There is nothing to compare when a song is not registered. Royalty Radar goes straight to the registration request, filled in from your catalog and ready to send.",
  "issue": "This work is not registered with SACEM. It received 1,084,467 streams in France in the reported period (Jul–Sep 2026), and the related royalties cannot be distributed until the work is registered.",
  "request": "Please register the work with the details above and allocate the royalties held for the streams reported in France.",
  "ready": "Ready to send to SACEM",
  "ref": "RR-FR-0005",
  "severity": "critical",
  "country": "FR",
  "comparedWith": "At SACEM"
 },
 {
  "rank": 6,
  "title": "Mâini Reci Pe Volan",
  "artist": "DJ Orvan, Aris Calbe",
  "isrc": "ROA7K2302758",
  "iswc": "T-631.691.672-8",
  "org": "MESAM",
  "streams": "2,227,257",
  "rate": "€0.0015",
  "writers": [
   {
    "name": "Ilinca Sârbulescu",
    "ipi": "00249827706",
    "share": "50%"
   },
   {
    "name": "Sorina Mățăuanu",
    "ipi": "00210053353",
    "share": "50%"
   }
  ],
  "diff": [],
  "marked": [],
  "kind": "Registration request",
  "to": "MESAM, Work Registration",
  "subject": "Unregistered work: Mâini Reci Pe Volan (DJ Orvan, Aris Calbe)",
  "head": "Nothing to compare",
  "note": "There is nothing to compare when a song is not registered. Royalty Radar goes straight to the registration request, filled in from your catalog and ready to send.",
  "issue": "This work is not registered with MESAM. It received 2,227,257 streams in Turkey in the reported period (Jul–Sep 2026), and the related royalties cannot be distributed until the work is registered.",
  "request": "Please register the work with the details above and allocate the royalties held for the streams reported in Turkey.",
  "ready": "Ready to send to MESAM",
  "ref": "RR-TR-0006",
  "severity": "critical",
  "country": "TR",
  "comparedWith": "At MESAM"
 },
 {
  "rank": 7,
  "title": "Wildfire Lullaby",
  "artist": "Tavo Rennick",
  "isrc": "ROB2Q2461214",
  "iswc": "T-927.537.643-0",
  "org": "MESAM",
  "streams": "1,280,170",
  "rate": "€0.0015",
  "writers": [
   {
    "name": "Bianca Drăgulescu",
    "ipi": "00896233790",
    "share": "55%"
   },
   {
    "name": "Ioana Șerban",
    "ipi": "00219540831",
    "share": "45%"
   }
  ],
  "diff": [],
  "marked": [],
  "kind": "Registration request",
  "to": "MESAM, Work Registration",
  "subject": "Unregistered work: Wildfire Lullaby (Tavo Rennick)",
  "head": "Nothing to compare",
  "note": "There is nothing to compare when a song is not registered. Royalty Radar goes straight to the registration request, filled in from your catalog and ready to send.",
  "issue": "This work is not registered with MESAM. It received 1,280,170 streams in Turkey in the reported period (Jul–Sep 2026), and the related royalties cannot be distributed until the work is registered.",
  "request": "Please register the work with the details above and allocate the royalties held for the streams reported in Turkey.",
  "ready": "Ready to send to MESAM",
  "ref": "RR-TR-0007",
  "severity": "critical",
  "country": "TR",
  "comparedWith": "At MESAM"
 },
 {
  "rank": 8,
  "title": "Tăceri Pe Repeat",
  "artist": "Elian Dorcas, Zefir",
  "isrc": "ROB2Q2431980",
  "iswc": "T-158.453.521-0",
  "org": "GEMA",
  "streams": "421,077",
  "rate": "€0.004",
  "writers": [
   {
    "name": "Bianca Drăgulescu",
    "ipi": "00896233790",
    "share": "100%"
   }
  ],
  "diff": [],
  "marked": [],
  "kind": "Registration request",
  "to": "GEMA, Work Registration",
  "subject": "Unregistered work: Tăceri Pe Repeat (Elian Dorcas, Zefir)",
  "head": "Nothing to compare",
  "note": "There is nothing to compare when a song is not registered. Royalty Radar goes straight to the registration request, filled in from your catalog and ready to send.",
  "issue": "This work is not registered with GEMA. It received 421,077 streams in Germany in the reported period (Jul–Sep 2026), and the related royalties cannot be distributed until the work is registered.",
  "request": "Please register the work with the details above and allocate the royalties held for the streams reported in Germany.",
  "ready": "Ready to send to GEMA",
  "ref": "RR-DE-0008",
  "severity": "critical",
  "country": "DE",
  "comparedWith": "At GEMA"
 },
 {
  "rank": 9,
  "title": "Luna Peste Cartierul Nou",
  "artist": "Ilka",
  "isrc": "ROB2Q2520290",
  "iswc": "T-203.901.283-4",
  "org": "GEMA",
  "streams": "",
  "rate": "€0.004",
  "writers": [
   {
    "name": "Radu Pâslaru",
    "ipi": "00395310485",
    "share": "55%"
   },
   {
    "name": "Carina Volbea",
    "ipi": "00134126396",
    "share": "45%"
   }
  ],
  "diff": [
   [
    "Writer",
    "Radu Pâslaru",
    "R. Paslaru"
   ],
   [
    "IPI",
    "00395310485",
    "missing"
   ]
  ],
  "marked": [
   "00395310485",
   "Radu Pâslaru"
  ],
  "kind": "Correction request",
  "to": "GEMA, Work Registration",
  "subject": "Writer name and missing IPI: Luna Peste Cartierul Nou",
  "head": "What differs",
  "note": "The work is registered, but GEMA cannot tell who the writer is. The document asks for the values from your catalog.",
  "issue": "The writer Radu Pâslaru is registered as “R. Paslaru”, without an IPI number. The 55% share of royalties from Germany cannot be allocated.",
  "request": "Please correct the writer to “Radu Pâslaru”, IPI 00395310485, and release the royalties held for this share.",
  "ready": "Ready to send to GEMA",
  "ref": "RR-DE-0009",
  "severity": "info",
  "country": "DE",
  "comparedWith": "At GEMA"
 },
 {
  "rank": 10,
  "title": "Fragile Fireworks",
  "artist": "Kaio Brandt",
  "isrc": "ROM3D2053270",
  "iswc": "T-521.453.189-7",
  "org": "MESAM",
  "streams": "",
  "rate": "€0.0015",
  "writers": [
   {
    "name": "Ioana Șerban",
    "ipi": "00219540831",
    "share": "33.33%"
   },
   {
    "name": "Diana Ostafie",
    "ipi": "00193349856",
    "share": "33.33%"
   },
   {
    "name": "Darius Vârlan",
    "ipi": "00826600539",
    "share": "33.34%"
   }
  ],
  "diff": [
   [
    "Writer",
    "Ioana Șerban",
    "Ioana Serban"
   ],
   [
    "IPI",
    "00219540831",
    "missing"
   ]
  ],
  "marked": [
   "00219540831",
   "Ioana Șerban"
  ],
  "kind": "Correction request",
  "to": "MESAM, Work Registration",
  "subject": "Writer name and missing IPI: Fragile Fireworks",
  "head": "What differs",
  "note": "The work is registered, but MESAM cannot tell who the writer is. The document asks for the values from your catalog.",
  "issue": "The writer Ioana Șerban is registered as “Ioana Serban”, without an IPI number. The 33.33% share of royalties from Turkey cannot be allocated.",
  "request": "Please correct the writer to “Ioana Șerban”, IPI 00219540831, and release the royalties held for this share.",
  "ready": "Ready to send to MESAM",
  "ref": "RR-TR-0010",
  "severity": "info",
  "country": "TR",
  "comparedWith": "At MESAM"
 },
 {
  "rank": 11,
  "title": "Shadow Carousel",
  "artist": "Ilka, Maelis",
  "isrc": "ROM3D1958083",
  "iswc": "T-867.607.278-8",
  "org": "GEMA",
  "streams": "",
  "rate": "€0.004",
  "writers": [
   {
    "name": "Darius Vârlan",
    "ipi": "00826600539",
    "share": "60%"
   },
   {
    "name": "Vlad Țîrlea",
    "ipi": "00126855092",
    "share": "40%"
   }
  ],
  "diff": [
   [
    "Darius Vârlan",
    "60%",
    "70%"
   ],
   [
    "Vlad Țîrlea",
    "40%",
    "30%"
   ]
  ],
  "marked": [
   "Darius Vârlan",
   "Vlad Țîrlea"
  ],
  "kind": "Correction request",
  "to": "GEMA, Work Registration",
  "subject": "Writer shares: Shadow Carousel",
  "head": "What differs",
  "note": "The writers are right, but their shares at GEMA are not the ones in your catalog.",
  "issue": "The shares on file do not match the agreed split: Darius Vârlan has 70% instead of 60%, Vlad Țîrlea has 30% instead of 40%.",
  "request": "Please correct the shares to the values above and adjust the royalties for the reported period.",
  "ready": "Ready to send to GEMA",
  "ref": "RR-DE-0011",
  "severity": "medium",
  "country": "DE",
  "comparedWith": "At GEMA"
 },
 {
  "rank": 12,
  "title": "Satellite Kisses",
  "artist": "Noira",
  "isrc": "ROB2Q2510544",
  "iswc": "T-642.136.977-0",
  "org": "SACEM",
  "streams": "",
  "rate": "€0.0035",
  "writers": [
   {
    "name": "Erik Dalgren",
    "ipi": "00200604502",
    "share": "70%"
   },
   {
    "name": "Lena Holtzer",
    "ipi": "00334760738",
    "share": "30%"
   }
  ],
  "diff": [
   [
    "Erik Dalgren",
    "70%",
    "80%"
   ],
   [
    "Lena Holtzer",
    "30%",
    "20%"
   ]
  ],
  "marked": [
   "Erik Dalgren",
   "Lena Holtzer"
  ],
  "kind": "Correction request",
  "to": "SACEM, Work Registration",
  "subject": "Writer shares: Satellite Kisses",
  "head": "What differs",
  "note": "The writers are right, but their shares at SACEM are not the ones in your catalog.",
  "issue": "The shares on file do not match the agreed split: Erik Dalgren has 80% instead of 70%, Lena Holtzer has 20% instead of 30%.",
  "request": "Please correct the shares to the values above and adjust the royalties for the reported period.",
  "ready": "Ready to send to SACEM",
  "ref": "RR-FR-0012",
  "severity": "medium",
  "country": "FR",
  "comparedWith": "At SACEM"
 },
 {
  "rank": 13,
  "title": "Ultimul Tramvai Spre Noi",
  "artist": "Mirto",
  "isrc": "ROM3D2415714",
  "iswc": "T-955.938.726-9",
  "org": "SACEM",
  "streams": "",
  "rate": "€0.0035",
  "writers": [
   {
    "name": "Ioana Șerban",
    "ipi": "00219540831",
    "share": "100%"
   }
  ],
  "diff": [
   [
    "IPI",
    "00219540831",
    "00219540942"
   ]
  ],
  "marked": [
   "00219540831"
  ],
  "kind": "Correction request",
  "to": "SACEM, Work Registration",
  "subject": "Writer IPI: Ultimul Tramvai Spre Noi",
  "head": "What differs",
  "note": "The work is registered, but SACEM cannot tell who the writer is. The document asks for the values from your catalog.",
  "issue": "The writer Ioana Șerban is registered with IPI 00219540942, which is not the number in our catalog. The 100% share of royalties from France cannot be allocated.",
  "request": "Please correct the writer to “Ioana Șerban”, IPI 00219540831, and release the royalties held for this share.",
  "ready": "Ready to send to SACEM",
  "ref": "RR-FR-0013",
  "severity": "info",
  "country": "FR",
  "comparedWith": "At SACEM"
 },
 {
  "rank": 14,
  "title": "Cartierul Meu De Aur",
  "artist": "Maelis",
  "isrc": "ROB2Q1827111",
  "iswc": "T-894.310.083-6",
  "org": "GEMA",
  "streams": "79,500",
  "rate": "€0.004",
  "writers": [
   {
    "name": "Robert Nedelcovici",
    "ipi": "00734036506",
    "share": "34%"
   },
   {
    "name": "Ioana Șerban",
    "ipi": "00219540831",
    "share": "33%"
   },
   {
    "name": "Ilinca Sârbulescu",
    "ipi": "00249827706",
    "share": "33%"
   }
  ],
  "diff": [
   [
    "Title",
    "Cartierul Meu De Aur",
    "Cartierul Meu De Aur - Remix 2024"
   ],
   [
    "ISRC",
    "ROB2Q1827111",
    "missing"
   ]
  ],
  "marked": [
   "ROB2Q1827111"
  ],
  "kind": "Usage claim",
  "to": "GEMA, Online Usage",
  "subject": "Streams without an ISRC: Cartierul Meu De Aur",
  "head": "What differs",
  "note": "The registration at GEMA is fine. The streaming platform reported the song without its recording code, so the money was not matched.",
  "issue": "79,500 streams in Germany were reported as “Cartierul Meu De Aur - Remix 2024”, without an ISRC. They belong to the work below.",
  "request": "Please match these streams to the work above and allocate the royalties held for them.",
  "ready": "Ready to send to GEMA",
  "ref": "RR-DE-0014",
  "severity": "info",
  "country": "DE",
  "comparedWith": "Platform report"
 },
 {
  "rank": 15,
  "title": "Rust And Roses",
  "artist": "Kassia",
  "isrc": "ROM3D2221179",
  "iswc": "T-795.890.631-7",
  "org": "SACEM",
  "streams": "",
  "rate": "€0.0035",
  "writers": [
   {
    "name": "Sebastian Tolbaru",
    "ipi": "00131994523",
    "share": "70%"
   },
   {
    "name": "Andrei Mărgineanu",
    "ipi": "00786579303",
    "share": "30%"
   }
  ],
  "diff": [
   [
    "ISWC",
    "T-795.890.631-7",
    "missing"
   ]
  ],
  "marked": [
   "T-795.890.631-7"
  ],
  "kind": "Correction request",
  "to": "SACEM, Work Registration",
  "subject": "Missing ISWC: Rust And Roses",
  "head": "What differs",
  "note": "The work is registered at SACEM, but without its international work code.",
  "issue": "The registration has no ISWC, so streams reported in France cannot be linked to this work automatically.",
  "request": "Please add ISWC T-795.890.631-7 to the registration and release the royalties held for this work.",
  "ready": "Ready to send to SACEM",
  "ref": "RR-FR-0015",
  "severity": "info",
  "country": "FR",
  "comparedWith": "At SACEM"
 },
 {
  "rank": 16,
  "title": "Țărm De Hârtie",
  "artist": "Fluxo",
  "isrc": "ROA7K2040769",
  "iswc": "T-116.070.149-9",
  "org": "GEMA",
  "streams": "66,000",
  "rate": "€0.004",
  "writers": [
   {
    "name": "Bianca Drăgulescu",
    "ipi": "00896233790",
    "share": "100%"
   }
  ],
  "diff": [
   [
    "Title",
    "Țărm De Hârtie",
    "Țărm De Hârtie [Official Audio]"
   ],
   [
    "ISRC",
    "ROA7K2040769",
    "missing"
   ]
  ],
  "marked": [
   "ROA7K2040769"
  ],
  "kind": "Usage claim",
  "to": "GEMA, Online Usage",
  "subject": "Streams without an ISRC: Țărm De Hârtie",
  "head": "What differs",
  "note": "The registration at GEMA is fine. The streaming platform reported the song without its recording code, so the money was not matched.",
  "issue": "66,000 streams in Germany were reported as “Țărm De Hârtie [Official Audio]”, without an ISRC. They belong to the work below.",
  "request": "Please match these streams to the work above and allocate the royalties held for them.",
  "ready": "Ready to send to GEMA",
  "ref": "RR-DE-0016",
  "severity": "info",
  "country": "DE",
  "comparedWith": "Platform report"
 },
 {
  "rank": 17,
  "title": "Rochie De Fum",
  "artist": "Velora",
  "isrc": "ROB2Q2500773",
  "iswc": "T-377.698.143-4",
  "org": "SACEM",
  "streams": "",
  "rate": "€0.0035",
  "writers": [
   {
    "name": "Mihai Bîrsănescu",
    "ipi": "00339670711",
    "share": "50%"
   },
   {
    "name": "Carina Volbea",
    "ipi": "00134126396",
    "share": "40%"
   }
  ],
  "diff": [
   [
    "ISWC",
    "T-377.698.143-4",
    "missing"
   ]
  ],
  "marked": [
   "T-377.698.143-4"
  ],
  "kind": "Correction request",
  "to": "SACEM, Work Registration",
  "subject": "Missing ISWC: Rochie De Fum",
  "head": "What differs",
  "note": "The work is registered at SACEM, but without its international work code.",
  "issue": "The registration has no ISWC, so streams reported in France cannot be linked to this work automatically.",
  "request": "Please add ISWC T-377.698.143-4 to the registration and release the royalties held for this work.",
  "ready": "Ready to send to SACEM",
  "ref": "RR-FR-0017",
  "severity": "info",
  "country": "FR",
  "comparedWith": "At SACEM"
 },
 {
  "rank": 18,
  "title": "Bilet Doar Dus Spre Mare",
  "artist": "DJ Orvan",
  "isrc": "ROZ4V2244609",
  "iswc": "T-300.281.010-9",
  "org": "GEMA",
  "streams": "55,250",
  "rate": "€0.004",
  "writers": [
   {
    "name": "Teodora Văleanu",
    "ipi": "00362950628",
    "share": "100%"
   }
  ],
  "diff": [
   [
    "Title",
    "Bilet Doar Dus Spre Mare",
    "BILET DOAR DUS SPRE MARE (Radio Edit)"
   ],
   [
    "ISRC",
    "ROZ4V2244609",
    "missing"
   ]
  ],
  "marked": [
   "ROZ4V2244609"
  ],
  "kind": "Usage claim",
  "to": "GEMA, Online Usage",
  "subject": "Streams without an ISRC: Bilet Doar Dus Spre Mare",
  "head": "What differs",
  "note": "The registration at GEMA is fine. The streaming platform reported the song without its recording code, so the money was not matched.",
  "issue": "55,250 streams in Germany were reported as “BILET DOAR DUS SPRE MARE (Radio Edit)”, without an ISRC. They belong to the work below.",
  "request": "Please match these streams to the work above and allocate the royalties held for them.",
  "ready": "Ready to send to GEMA",
  "ref": "RR-DE-0018",
  "severity": "info",
  "country": "DE",
  "comparedWith": "Platform report"
 },
 {
  "rank": 19,
  "title": "Echoes In Chrome",
  "artist": "Velora, Seline Mavra",
  "isrc": "ROZ4V2257561",
  "iswc": "T-133.523.720-7",
  "org": "SACEM",
  "streams": "",
  "rate": "€0.0035",
  "writers": [
   {
    "name": "Carina Volbea",
    "ipi": "00134126396",
    "share": "33.33%"
   },
   {
    "name": "Ovidiu Pantazescu",
    "ipi": "00702632297",
    "share": "33.33%"
   },
   {
    "name": "Iris Gavrilet",
    "ipi": "00746412689",
    "share": "33.34%"
   }
  ],
  "diff": [
   [
    "ISWC",
    "T-133.523.720-7",
    "missing"
   ]
  ],
  "marked": [
   "T-133.523.720-7"
  ],
  "kind": "Correction request",
  "to": "SACEM, Work Registration",
  "subject": "Missing ISWC: Echoes In Chrome",
  "head": "What differs",
  "note": "The work is registered at SACEM, but without its international work code.",
  "issue": "The registration has no ISWC, so streams reported in France cannot be linked to this work automatically.",
  "request": "Please add ISWC T-133.523.720-7 to the registration and release the royalties held for this work.",
  "ready": "Ready to send to SACEM",
  "ref": "RR-FR-0019",
  "severity": "info",
  "country": "FR",
  "comparedWith": "At SACEM"
 },
 {
  "rank": 20,
  "title": "Somn Pe Marginea Lunii",
  "artist": "Noira",
  "isrc": "ROA7K2475575",
  "iswc": "T-204.095.531-4",
  "org": "SACEM",
  "streams": "48,000",
  "rate": "€0.0035",
  "writers": [
   {
    "name": "Paul Strejaru",
    "ipi": "00553035110",
    "share": "75%"
   },
   {
    "name": "Teodora Văleanu",
    "ipi": "00362950628",
    "share": "25%"
   }
  ],
  "diff": [
   [
    "ISRC",
    "ROA7K2475575",
    "missing"
   ]
  ],
  "marked": [
   "ROA7K2475575"
  ],
  "kind": "Usage claim",
  "to": "SACEM, Online Usage",
  "subject": "Streams without an ISRC: Somn Pe Marginea Lunii",
  "head": "What differs",
  "note": "The registration at SACEM is fine. The streaming platform reported the song without its recording code, so the money was not matched.",
  "issue": "48,000 streams in France were reported as “Somn Pe Marginea Lunii”, without an ISRC. They belong to the work below.",
  "request": "Please match these streams to the work above and allocate the royalties held for them.",
  "ready": "Ready to send to SACEM",
  "ref": "RR-FR-0020",
  "severity": "info",
  "country": "FR",
  "comparedWith": "Platform report"
 },
 {
  "rank": 21,
  "title": "Cerul Meu De Carton",
  "artist": "Elian Dorcas",
  "isrc": "ROB2Q2502261",
  "iswc": "T-099.915.275-4",
  "org": "GEMA",
  "streams": "37,000",
  "rate": "€0.004",
  "writers": [
   {
    "name": "Diana Ostafie",
    "ipi": "00193349856",
    "share": "40%"
   },
   {
    "name": "Erik Dalgren",
    "ipi": "00200604502",
    "share": "40%"
   },
   {
    "name": "Carina Volbea",
    "ipi": "00134126396",
    "share": "30%"
   }
  ],
  "diff": [
   [
    "ISRC",
    "ROB2Q2502261",
    "missing"
   ]
  ],
  "marked": [
   "ROB2Q2502261"
  ],
  "kind": "Usage claim",
  "to": "GEMA, Online Usage",
  "subject": "Streams without an ISRC: Cerul Meu De Carton",
  "head": "What differs",
  "note": "The registration at GEMA is fine. The streaming platform reported the song without its recording code, so the money was not matched.",
  "issue": "37,000 streams in Germany were reported as “Cerul Meu De Carton”, without an ISRC. They belong to the work below.",
  "request": "Please match these streams to the work above and allocate the royalties held for them.",
  "ready": "Ready to send to GEMA",
  "ref": "RR-DE-0021",
  "severity": "info",
  "country": "DE",
  "comparedWith": "Platform report"
 },
 {
  "rank": 22,
  "title": "Glass Highway",
  "artist": "Kaio Brandt",
  "isrc": "ROZ4V1974178",
  "iswc": "T-840.348.305-0",
  "org": "SACEM",
  "streams": "33,429",
  "rate": "€0.0035",
  "writers": [
   {
    "name": "Diana Ostafie",
    "ipi": "00193349856",
    "share": "60%"
   },
   {
    "name": "Lena Holtzer",
    "ipi": "00334760738",
    "share": "40%"
   }
  ],
  "diff": [
   [
    "ISRC",
    "ROZ4V1974178",
    "missing"
   ]
  ],
  "marked": [
   "ROZ4V1974178"
  ],
  "kind": "Usage claim",
  "to": "SACEM, Online Usage",
  "subject": "Streams without an ISRC: Glass Highway",
  "head": "What differs",
  "note": "The registration at SACEM is fine. The streaming platform reported the song without its recording code, so the money was not matched.",
  "issue": "33,429 streams in France were reported as “Glass Highway”, without an ISRC. They belong to the work below.",
  "request": "Please match these streams to the work above and allocate the royalties held for them.",
  "ready": "Ready to send to SACEM",
  "ref": "RR-FR-0022",
  "severity": "info",
  "country": "FR",
  "comparedWith": "Platform report"
 },
 {
  "rank": 23,
  "title": "Vară În Mansardă",
  "artist": "Elian Dorcas",
  "isrc": "ROZ4V1932592",
  "iswc": "T-205.718.272-3",
  "org": "MESAM",
  "streams": "",
  "rate": "€0.0015",
  "writers": [
   {
    "name": "Diana Ostafie",
    "ipi": "00193349856",
    "share": "40%"
   },
   {
    "name": "Victor Albeanu",
    "ipi": "00868820204",
    "share": "40%"
   },
   {
    "name": "Ioana Șerban",
    "ipi": "00219540831",
    "share": "20%"
   }
  ],
  "diff": [
   [
    "Diana Ostafie",
    "40%",
    "50%"
   ],
   [
    "Victor Albeanu",
    "40%",
    "30%"
   ]
  ],
  "marked": [
   "Diana Ostafie",
   "Victor Albeanu"
  ],
  "kind": "Correction request",
  "to": "MESAM, Work Registration",
  "subject": "Writer shares: Vară În Mansardă",
  "head": "What differs",
  "note": "The writers are right, but their shares at MESAM are not the ones in your catalog.",
  "issue": "The shares on file do not match the agreed split: Diana Ostafie has 50% instead of 40%, Victor Albeanu has 30% instead of 40%.",
  "request": "Please correct the shares to the values above and adjust the royalties for the reported period.",
  "ready": "Ready to send to MESAM",
  "ref": "RR-TR-0023",
  "severity": "medium",
  "country": "TR",
  "comparedWith": "At MESAM"
 },
 {
  "rank": 24,
  "title": "Pași Pe Gheață Subțire",
  "artist": "Elian Dorcas, Seline Mavra",
  "isrc": "ROM3D2023207",
  "iswc": "T-946.413.444-6",
  "org": "GEMA",
  "streams": "",
  "rate": "€0.004",
  "writers": [
   {
    "name": "Mihai Bîrsănescu",
    "ipi": "00339670711",
    "share": "50%"
   },
   {
    "name": "Darius Vârlan",
    "ipi": "00826600539",
    "share": "30%"
   },
   {
    "name": "Nadia Cerneaga",
    "ipi": "00349817734",
    "share": "15%"
   }
  ],
  "diff": [],
  "marked": [],
  "kind": "Share confirmation",
  "to": "The writers of this work",
  "subject": "Please confirm your share: Pași Pe Gheață Subțire",
  "head": "Your catalog is wrong",
  "note": "The shares in your own catalog add up to 95%. Only the writers can say what is right, so this document goes to them, not to GEMA.",
  "issue": "The shares we hold for this work add up to 95%, not 100%. Until they are confirmed, GEMA cannot pay out the royalties from Germany.",
  "request": "Please check the share next to your name and reply with the correct value. The shares of all writers must add up to 100%.",
  "ready": "Ready to send to the writers",
  "ref": "RR-DE-0024",
  "severity": "medium",
  "country": "DE",
  "comparedWith": "At GEMA"
 },
 {
  "rank": 25,
  "title": "Orașul Nu Doarme Azi",
  "artist": "Fluxo",
  "isrc": "ROM3D2591681",
  "iswc": "T-275.139.575-5",
  "org": "MESAM",
  "streams": "",
  "rate": "€0.0015",
  "writers": [
   {
    "name": "Diana Ostafie",
    "ipi": "00193349856",
    "share": "33.33%"
   },
   {
    "name": "Teodora Văleanu",
    "ipi": "00362950628",
    "share": "33.33%"
   },
   {
    "name": "Darius Vârlan",
    "ipi": "00826600539",
    "share": "33.34%"
   }
  ],
  "diff": [
   [
    "ISWC",
    "T-275.139.575-5",
    "missing"
   ]
  ],
  "marked": [
   "T-275.139.575-5"
  ],
  "kind": "Correction request",
  "to": "MESAM, Work Registration",
  "subject": "Missing ISWC: Orașul Nu Doarme Azi",
  "head": "What differs",
  "note": "The work is registered at MESAM, but without its international work code.",
  "issue": "The registration has no ISWC, so streams reported in Turkey cannot be linked to this work automatically.",
  "request": "Please add ISWC T-275.139.575-5 to the registration and release the royalties held for this work.",
  "ready": "Ready to send to MESAM",
  "ref": "RR-TR-0025",
  "severity": "info",
  "country": "TR",
  "comparedWith": "At MESAM"
 },
 {
  "rank": 26,
  "title": "Cerul Meu De Carton",
  "artist": "Elian Dorcas",
  "isrc": "ROB2Q2502261",
  "iswc": "T-099.915.275-4",
  "org": "SACEM",
  "streams": "",
  "rate": "€0.0035",
  "writers": [
   {
    "name": "Diana Ostafie",
    "ipi": "00193349856",
    "share": "40%"
   },
   {
    "name": "Erik Dalgren",
    "ipi": "00200604502",
    "share": "40%"
   },
   {
    "name": "Carina Volbea",
    "ipi": "00134126396",
    "share": "30%"
   }
  ],
  "diff": [],
  "marked": [],
  "kind": "Share confirmation",
  "to": "The writers of this work",
  "subject": "Please confirm your share: Cerul Meu De Carton",
  "head": "Your catalog is wrong",
  "note": "The shares in your own catalog add up to 110%. Only the writers can say what is right, so this document goes to them, not to SACEM.",
  "issue": "The shares we hold for this work add up to 110%, not 100%. Until they are confirmed, SACEM cannot pay out the royalties from France.",
  "request": "Please check the share next to your name and reply with the correct value. The shares of all writers must add up to 100%.",
  "ready": "Ready to send to the writers",
  "ref": "RR-FR-0026",
  "severity": "medium",
  "country": "FR",
  "comparedWith": "At SACEM"
 },
 {
  "rank": 27,
  "title": "Cartierul Meu De Aur",
  "artist": "Maelis",
  "isrc": "ROB2Q1827111",
  "iswc": "T-894.310.083-6",
  "org": "MESAM",
  "streams": "42,000",
  "rate": "€0.0015",
  "writers": [
   {
    "name": "Robert Nedelcovici",
    "ipi": "00734036506",
    "share": "34%"
   },
   {
    "name": "Ioana Șerban",
    "ipi": "00219540831",
    "share": "33%"
   },
   {
    "name": "Ilinca Sârbulescu",
    "ipi": "00249827706",
    "share": "33%"
   }
  ],
  "diff": [
   [
    "Title",
    "Cartierul Meu De Aur",
    "Cartierul Meu De Aur feat. Maelis"
   ],
   [
    "ISRC",
    "ROB2Q1827111",
    "missing"
   ]
  ],
  "marked": [
   "ROB2Q1827111"
  ],
  "kind": "Usage claim",
  "to": "MESAM, Online Usage",
  "subject": "Streams without an ISRC: Cartierul Meu De Aur",
  "head": "What differs",
  "note": "The registration at MESAM is fine. The streaming platform reported the song without its recording code, so the money was not matched.",
  "issue": "42,000 streams in Turkey were reported as “Cartierul Meu De Aur feat. Maelis”, without an ISRC. They belong to the work below.",
  "request": "Please match these streams to the work above and allocate the royalties held for them.",
  "ready": "Ready to send to MESAM",
  "ref": "RR-TR-0027",
  "severity": "info",
  "country": "TR",
  "comparedWith": "Platform report"
 },
 {
  "rank": 28,
  "title": "Inimă De Asfalt Cald",
  "artist": "Fluxo",
  "isrc": "ROA7K1984247",
  "iswc": "T-460.219.456-2",
  "org": "MESAM",
  "streams": "38,667",
  "rate": "€0.0015",
  "writers": [
   {
    "name": "Victor Albeanu",
    "ipi": "00868820204",
    "share": "34%"
   },
   {
    "name": "Darius Vârlan",
    "ipi": "00826600539",
    "share": "33%"
   },
   {
    "name": "Iris Gavrilet",
    "ipi": "00746412689",
    "share": "33%"
   }
  ],
  "diff": [
   [
    "ISRC",
    "ROA7K1984247",
    "missing"
   ]
  ],
  "marked": [
   "ROA7K1984247"
  ],
  "kind": "Usage claim",
  "to": "MESAM, Online Usage",
  "subject": "Streams without an ISRC: Inimă De Asfalt Cald",
  "head": "What differs",
  "note": "The registration at MESAM is fine. The streaming platform reported the song without its recording code, so the money was not matched.",
  "issue": "38,667 streams in Turkey were reported as “Inimă De Asfalt Cald”, without an ISRC. They belong to the work below.",
  "request": "Please match these streams to the work above and allocate the royalties held for them.",
  "ready": "Ready to send to MESAM",
  "ref": "RR-TR-0028",
  "severity": "info",
  "country": "TR",
  "comparedWith": "Platform report"
 },
 {
  "rank": 29,
  "title": "Când Se Stinge Orașul",
  "artist": "Elian Dorcas",
  "isrc": "ROA7K2329390",
  "iswc": "T-698.086.909-1",
  "org": "MESAM",
  "streams": "32,667",
  "rate": "€0.0015",
  "writers": [
   {
    "name": "Lena Holtzer",
    "ipi": "00334760738",
    "share": "33.33%"
   },
   {
    "name": "Teodora Văleanu",
    "ipi": "00362950628",
    "share": "33.33%"
   },
   {
    "name": "Vlad Țîrlea",
    "ipi": "00126855092",
    "share": "33.34%"
   }
  ],
  "diff": [
   [
    "ISRC",
    "ROA7K2329390",
    "missing"
   ]
  ],
  "marked": [
   "ROA7K2329390"
  ],
  "kind": "Usage claim",
  "to": "MESAM, Online Usage",
  "subject": "Streams without an ISRC: Când Se Stinge Orașul",
  "head": "What differs",
  "note": "The registration at MESAM is fine. The streaming platform reported the song without its recording code, so the money was not matched.",
  "issue": "32,667 streams in Turkey were reported as “Când Se Stinge Orașul”, without an ISRC. They belong to the work below.",
  "request": "Please match these streams to the work above and allocate the royalties held for them.",
  "ready": "Ready to send to MESAM",
  "ref": "RR-TR-0029",
  "severity": "info",
  "country": "TR",
  "comparedWith": "Platform report"
 },
 {
  "rank": 30,
  "title": "Rochie De Fum",
  "artist": "Velora",
  "isrc": "ROB2Q2500773",
  "iswc": "T-377.698.143-4",
  "org": "MESAM",
  "streams": "",
  "rate": "€0.0015",
  "writers": [
   {
    "name": "Mihai Bîrsănescu",
    "ipi": "00339670711",
    "share": "50%"
   },
   {
    "name": "Carina Volbea",
    "ipi": "00134126396",
    "share": "40%"
   }
  ],
  "diff": [],
  "marked": [],
  "kind": "Share confirmation",
  "to": "The writers of this work",
  "subject": "Please confirm your share: Rochie De Fum",
  "head": "Your catalog is wrong",
  "note": "The shares in your own catalog add up to 90%. Only the writers can say what is right, so this document goes to them, not to MESAM.",
  "issue": "The shares we hold for this work add up to 90%, not 100%. Until they are confirmed, MESAM cannot pay out the royalties from Turkey.",
  "request": "Please check the share next to your name and reply with the correct value. The shares of all writers must add up to 100%.",
  "ready": "Ready to send to the writers",
  "ref": "RR-TR-0030",
  "severity": "medium",
  "country": "TR",
  "comparedWith": "At MESAM"
 }
];
