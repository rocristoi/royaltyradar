"""Synthetic demo data: 80 songs, 4 territories, ~40 planted errors (roadmap page 4).

    python scripts/generate_data.py            # writes data/*.csv
    python scripts/generate_data.py --out DIR

Deterministic (seed 42), so answer_key.csv always matches what was planted.
Besides the planted errors, dsp_usage.csv carries matching tests that are NOT errors:
version variants ("Radio Edit", "feat.", "Remix 2024"), missing ISRCs, typos, and
a few foreign titles that look like ours (the AI tier should reject them).
"""

from __future__ import annotations

import argparse
import csv
import random
from pathlib import Path

SEED = 42
TERRITORIES = ["RO", "DE", "TR", "FR"]
SOCIETIES = {"RO": "UCMR-ADA", "DE": "GEMA", "TR": "MESAM", "FR": "SACEM"}
DSPS = ["Spotify", "YouTube Music", "Apple Music", "Deezer"]
PERIOD = "2026-Q3"

# Chance a song streams in a territory, and median streams there (log-normal).
# Romanian pop travels well in Turkey and Germany: that is where the money is.
REACH = {"RO": 0.95, "DE": 0.55, "TR": 0.5, "FR": 0.35}
MEDIAN_STREAMS = {"RO": 90_000, "DE": 160_000, "TR": 220_000, "FR": 60_000}

TITLES = [
    "Inima mea", "Dor de tine", "Nopțile albe", "Lumina de pe cer", "Acasă", "Până la soare",
    "Fată dragă", "Ploaie de vară", "Visul nostru", "Străzi pustii", "Cerul din ochii tăi",
    "Pași pe nisip", "Marea neagră", "Doar o noapte", "Țară dragă", "Fluturi", "Dansează cu mine",
    "Inimă de gheață", "Noaptea târziu", "Ultimul tren", "Luna plină", "Sărut de foc", "Zâmbește",
    "Drumul spre casă", "Totul pentru tine", "Aripi", "Copilăria", "Răsărit", "Vântul de est",
    "Mii de stele", "Lacrimi de înger", "Amintiri", "Tu și eu", "Vara noastră", "În ritmul tău",
    "Nu pleca", "Orașul meu", "Clipa", "Focul din noi", "Femeia mea", "Petale", "Orizont",
    "Cântec de leagăn", "Toamna", "Dragostea din tei", "Valuri", "Lumea mea", "Taina",
    "Iarna albă", "Baladă pentru tine", "Ochii tăi verzi", "Stele căzătoare", "Mâine",
    "Prima iubire", "Fără tine", "Zori de zi", "Cerul meu", "Inima nebună", "Sub pod",
    "Noi doi", "Zbor", "Ce frumoasă ești", "Ritmul nopții", "București", "Viața mea",
    "Cafea și ploaie", "Lumini de oraș", "Șoapte", "Mereu", "Iubire fără sfârșit", "Furtuna",
    "Liniștea", "Oglinda", "Păpădie", "Ecou", "Dulce", "Mirajul", "Floare de colț", "Țărmul",
    "Ceasul",
]
ARTISTS = [
    "Ana Ilie", "Vlad Stan", "Ioana Mihai", "Andrei Radu", "Delia Cristea", "Mihai Ene",
    "Alexandra Neagu", "Robert Dinu", "Irina Toma", "Carla Matei", "Sorin Lupu", "Elena Badea",
]
FEATURED = ["Kerem", "DJ Sava", "Lili", "Marco", "Selin", "Paul Ionescu"]
WRITERS = [
    "Ana Ilie", "Vlad Stan", "Ioana Mihai", "Andrei Radu", "Delia Cristea", "Mihai Ene",
    "Alexandra Neagu", "Robert Dinu", "Irina Toma", "Carla Matei", "Sorin Lupu", "Elena Badea",
    "Ștefan Popescu", "Cătălin Dumitrescu", "Bogdan Georgescu", "Răzvan Stoica", "Ionuț Marinescu",
    "Laura Constantin", "Gabriela Florea", "Tudor Munteanu", "Raluca Sandu", "Cristina Nistor",
    "Marius Pătrașcu", "Adrian Zamfir", "Oana Vasilescu", "Dragoș Ilinca", "Teodora Barbu",
    "Silviu Moldovan", "Bianca Stanciu", "Florin Țurcanu",
]
SPLITS = {1: [[100]], 2: [[50, 50], [60, 40], [70, 30]], 3: [[40, 30, 30], [50, 25, 25], [34, 33, 33]],
          4: [[25, 25, 25, 25], [40, 20, 20, 20], [30, 30, 20, 20]]}
VERSIONS = ["(Radio Edit)", "(Extended Mix)", "- Remix 2024", "(Live)", "(Acoustic)", "[Remastered]"]
# Our songs reported with a subtitle or translated title: fuzzy is unsure, the AI tier should link them.
SUBTITLES = {"Dragostea din tei": "(Numa Numa)", "Ce frumoasă ești": "(Tu)", "Drumul spre casă": "(Home)"}
# Foreign songs whose titles look like ours: the AI tier should say "not ours".
FOREIGN = ["Inimă rea", "Dor de mare", "Luna plina de dor", "Acasa la noi"]

# How many of each planted error (40 in total).
PLANT = {"unregistered": 8, "split_not_100": 6, "split_mismatch": 7, "title_mismatch": 7,
         "missing_iswc": 6, "wrong_writer": 6}


def isrc(i: int) -> str:
    return f"RO-RR1-26-{i:05d}"


def iswc(rng: random.Random) -> str:
    d = [rng.randint(0, 9) for _ in range(9)]
    check = (1 + sum((k + 1) * v for k, v in enumerate(d))) % 10
    s = "".join(map(str, d))
    return f"T-{s[:3]}.{s[3:6]}.{s[6:]}-{check}"


def strip_diacritics(s: str) -> str:
    table = str.maketrans("ăâîșşțţĂÂÎȘŞȚŢ", "aaissttAAISSTT")
    return s.translate(table)


def make_catalog(rng: random.Random, n: int = 80) -> list[dict]:
    ipis = {w: f"{rng.randint(10**9, 10**10 - 1):011d}" for w in WRITERS}
    rows = []
    for i in range(n):
        song_id = f"S{i + 1:03d}"
        artist = ARTISTS[i % len(ARTISTS)]
        k = rng.choices([1, 2, 3, 4], weights=[1, 4, 3, 2])[0]
        writers = [artist] + rng.sample([w for w in WRITERS if w != artist], k - 1)
        split = rng.choice(SPLITS[k])
        code = iswc(rng)
        for w, share in zip(writers, split):
            rows.append({"song_id": song_id, "title": TITLES[i], "artists": artist, "isrc": isrc(i + 1),
                         "iswc": code, "writer_name": w, "writer_ipi": ipis[w], "share_pct": share})
    return rows


def songs_of(catalog: list[dict]) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = {}
    for r in catalog:
        out.setdefault(r["song_id"], []).append(r)
    return out


def make_streams(rng: random.Random, songs: dict[str, list[dict]]) -> dict[tuple[str, str], int]:
    """Total streams per (song, territory); the usage rows split these across DSPs."""
    streams = {}
    for sid in songs:
        for t in TERRITORIES:
            if rng.random() < REACH[t]:
                streams[(sid, t)] = int(rng.lognormvariate(0, 0.9) * MEDIAN_STREAMS[t])
    return streams


def make_registrations(songs: dict[str, list[dict]], streams: dict) -> list[dict]:
    rows = []
    for (sid, t) in sorted(streams, key=lambda k: (k[0], TERRITORIES.index(k[1]))):
        for w in songs[sid]:
            rows.append({"territory": t, "society": SOCIETIES[t], "title": w["title"], "iswc": w["iswc"],
                         "writer_name": w["writer_name"], "writer_ipi": w["writer_ipi"],
                         "share_pct": w["share_pct"]})
    return rows


def make_usage(rng: random.Random, songs: dict[str, list[dict]], streams: dict) -> list[dict]:
    rows = []
    for (sid, t), total in sorted(streams.items(), key=lambda kv: (kv[0][0], TERRITORIES.index(kv[0][1]))):
        first = songs[sid][0]
        dsps = rng.sample(DSPS, rng.randint(1, 3))
        weights = [rng.random() + 0.2 for _ in dsps]
        for dsp, w in zip(dsps, weights):
            title, code = first["title"], first["isrc"]
            roll = rng.random()
            if roll < 0.12:
                title = f"{title} {rng.choice(VERSIONS)}"
            elif roll < 0.2:
                title = f"{title} feat. {rng.choice(FEATURED)}"
            elif roll < 0.26:
                title = strip_diacritics(title).upper()
            if rng.random() < 0.3:
                code = code.replace("-", "")  # same code, other spelling
            if rng.random() < 0.08:
                code = ""  # no ISRC: only the title can link this row
            rows.append({"territory": t, "dsp": dsp, "reported_title": title, "isrc": code,
                         "streams": max(1, int(total * w / sum(weights))), "period": PERIOD})
    return rows


def typo(rng: random.Random, title: str) -> str:
    """Drop one letter from the longest word: 'Lumina de pe cer' -> 'Lumna de pe cer'."""
    words = title.split()
    i = max(range(len(words)), key=lambda k: len(words[k]))
    w = words[i]
    if len(w) > 4:
        j = rng.randint(1, len(w) - 2)
        words[i] = w[:j] + w[j + 1:]
    return " ".join(words)


def add_matching_tests(rng: random.Random, songs: dict, streams: dict, usage: list[dict]) -> None:
    """Rows without ISRC that only fuzzy/AI matching can place (not errors)."""
    candidates = [k for k in sorted(streams) if len(songs[k[0]][0]["title"]) >= 8]
    for sid, t in rng.sample(candidates, 4):
        usage.append({"territory": t, "dsp": "YouTube Music",
                      "reported_title": f"{typo(rng, songs[sid][0]['title'])} (Live)", "isrc": "",
                      "streams": rng.randint(8_000, 40_000), "period": PERIOD})
    for sid, rows in songs.items():
        title = rows[0]["title"]
        if title in SUBTITLES:
            t = next((t for t in TERRITORIES if (sid, t) in streams), "RO")
            usage.append({"territory": t, "dsp": "YouTube Music", "reported_title": f"{title} {SUBTITLES[title]}",
                          "isrc": "", "streams": rng.randint(15_000, 60_000), "period": PERIOD})
    for title in FOREIGN:
        usage.append({"territory": rng.choice(TERRITORIES), "dsp": "Spotify", "reported_title": title,
                      "isrc": "", "streams": rng.randint(5_000, 30_000), "period": PERIOD})


def plant_errors(rng: random.Random, songs: dict, streams: dict, regs: list[dict]) -> tuple[list[dict], list[dict]]:
    """Plant the errors in the registrations; each error gets its own (song, territory)."""
    key: list[dict] = []
    pairs = sorted(streams)
    rng.shuffle(pairs)

    def take(pred, n: int) -> list[tuple[str, str]]:
        picked = []
        for p in list(pairs):
            if len(picked) == n:
                break
            if pred(p):
                picked.append(p)
                pairs.remove(p)
        return picked

    def reg_rows(sid: str, t: str) -> list[dict]:
        title = songs[sid][0]["title"]
        code = songs[sid][0]["iswc"]
        return [r for r in regs if r["territory"] == t and r["iswc"] == code and r["title"] == title]

    def note(kind, sid, t, text):
        key.append({"song_id": sid, "territory": t, "error_type": kind, "note": text})

    # 🔴 unregistered: the biggest streams in DE/TR, so the story writes itself.
    heavy = sorted((p for p in pairs if p[1] in ("DE", "TR")), key=lambda p: -streams[p])[:20]
    for sid, t in take(lambda p: p in heavy, PLANT["unregistered"]):
        for r in reg_rows(sid, t):
            regs.remove(r)
        note("unregistered", sid, t, f"Not registered at {SOCIETIES[t]}")

    multi = lambda p: len(songs[p[0]]) >= 2  # noqa: E731
    unequal = lambda p: len({w["share_pct"] for w in songs[p[0]]}) >= 2  # noqa: E731

    for sid, t in take(multi, PLANT["split_not_100"]):
        r = reg_rows(sid, t)[-1]
        cut = rng.choice([5, 10, 15, 20])
        r["share_pct"] = max(1, r["share_pct"] - cut)
        total = sum(x["share_pct"] for x in reg_rows(sid, t))
        note("split_not_100", sid, t, f"{r['writer_name']} registered with {r['share_pct']}% (shares sum to {total}%)")

    for sid, t in take(lambda p: multi(p) and unequal(p), PLANT["split_mismatch"]):
        rows = reg_rows(sid, t)
        a, b = max(rows, key=lambda r: r["share_pct"]), min(rows, key=lambda r: r["share_pct"])
        a["share_pct"], b["share_pct"] = b["share_pct"], a["share_pct"]
        note("split_mismatch", sid, t, f"Shares of {a['writer_name']} and {b['writer_name']} swapped")

    for sid, t in take(lambda p: True, PLANT["title_mismatch"]):
        title = songs[sid][0]["title"]
        variants = [title.upper(), f"{title} (Radio Edit)", f"{title} feat. {rng.choice(FEATURED)}"]
        if strip_diacritics(title) != title:
            variants += [strip_diacritics(title)] * 2
        new = rng.choice(variants)
        for r in reg_rows(sid, t):
            r["title"] = new
        note("title_mismatch", sid, t, f"Registered as '{new}'")

    for sid, t in take(lambda p: True, PLANT["missing_iswc"]):
        for r in reg_rows(sid, t):
            r["iswc"] = ""
        note("missing_iswc", sid, t, "ISWC missing in registration")

    for sid, t in take(multi, PLANT["wrong_writer"]):
        r = rng.choice(reg_rows(sid, t))
        if rng.random() < 0.5:
            ipi = list(r["writer_ipi"])
            k = rng.randint(3, len(ipi) - 1)
            ipi[k] = str((int(ipi[k]) + rng.randint(1, 8)) % 10)
            r["writer_ipi"] = "".join(ipi)
            note("wrong_writer", sid, t, f"Wrong IPI for {r['writer_name']}")
        else:
            old = r["writer_name"]
            first, last = old.split(" ", 1)
            j = rng.randint(1, len(last) - 2)
            r["writer_name"] = f"{first} {last[:j]}{last[j + 1:]}"
            note("wrong_writer", sid, t, f"Writer name misspelled: '{r['writer_name']}' instead of '{old}'")

    return regs, key


def write(path: Path, rows: list[dict], columns: list[str]) -> None:
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=columns)
        w.writeheader()
        w.writerows(rows)


def generate(out: Path, seed: int = SEED) -> dict[str, int]:
    rng = random.Random(seed)
    catalog = make_catalog(rng)
    songs = songs_of(catalog)
    streams = make_streams(rng, songs)
    regs = make_registrations(songs, streams)
    usage = make_usage(rng, songs, streams)
    add_matching_tests(rng, songs, streams, usage)
    regs, key = plant_errors(rng, songs, streams, regs)

    # A few code spellings that normalisation must absorb.
    for r in regs:
        if r["iswc"] and rng.random() < 0.15:
            r["iswc"] = r["iswc"].replace("-", "").replace(".", "")

    out.mkdir(parents=True, exist_ok=True)
    write(out / "catalog.csv", catalog,
          ["song_id", "title", "artists", "isrc", "iswc", "writer_name", "writer_ipi", "share_pct"])
    write(out / "registrations.csv", regs,
          ["territory", "society", "title", "iswc", "writer_name", "writer_ipi", "share_pct"])
    write(out / "dsp_usage.csv", usage, ["territory", "dsp", "reported_title", "isrc", "streams", "period"])
    key.sort(key=lambda r: (r["song_id"], r["territory"]))
    write(out / "answer_key.csv", key, ["song_id", "territory", "error_type", "note"])
    return {"songs": len(songs), "catalog": len(catalog), "registrations": len(regs),
            "dsp_usage": len(usage), "planted": len(key)}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", default=str(Path(__file__).resolve().parent.parent / "data"))
    parser.add_argument("--seed", type=int, default=SEED)
    args = parser.parse_args()
    print(generate(Path(args.out), args.seed))


if __name__ == "__main__":
    main()
