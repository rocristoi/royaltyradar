"""H8 checkpoint in the terminal: files in, problems and the total out.

    python -m royaltyradar data/            # summary + top 10
    python -m royaltyradar data/ --score    # + "X din Y" against answer_key.csv
    python -m royaltyradar data/ --offline  # Claude only from the cache
"""

from __future__ import annotations

import argparse
import os

from .diagnose import COUNTRY, fmt_int
from .schema import ErrorType


def eur(x: float) -> str:
    return f"{fmt_int(round(x))} €"


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="royaltyradar")
    parser.add_argument("data_dir", nargs="?", default="data")
    parser.add_argument("--score", action="store_true", help="compare with answer_key.csv")
    parser.add_argument("--offline", action="store_true", help="never call Claude; use the cache only")
    parser.add_argument("--top", type=int, default=10)
    args = parser.parse_args(argv)
    if args.offline:
        os.environ["RR_OFFLINE"] = "1"

    # Imported here so --offline is set before the LLM module reads the environment.
    from .evaluate import score
    from .loader import clean, load_answer_key, load_dir, validate
    from .pipeline import analyze

    frames = clean(load_dir(args.data_dir))
    for name, df in frames.items():
        print(f"{name}: {len(df)} rânduri")
    for warning in validate(frames):
        print(f"  ! {warning}")

    analysis = analyze(frames)
    if analysis.pending:
        print(f"\nPasul următor de implementat: {analysis.pending}")
        return

    print("\nPotriviri (rânduri legate de catalog, pe treaptă):")
    for table, counts in analysis.matches.stats.items():
        print(f"  {table:14} " + " · ".join(f"{m} {n}" for m, n in counts.items()))
    print(f"  ascultări nepotrivite (black box): {fmt_int(analysis.matches.unmatched_streams)}")

    print(f"\n{analysis.headline}\n")
    for _, row in analysis.by_territory.iterrows():
        print(f"  {row['territory']}  {COUNTRY.get(row['territory'], ''):10} {eur(row['blocked_eur']):>10}"
              f"   {row['issues']} probleme")

    print(f"\nTop {args.top} probleme, după bani:")
    for i, issue in enumerate(analysis.issues[: args.top], 1):
        sev = ErrorType(issue.error_type).severity.value
        print(f"  {i:2}. {sev} {eur(issue.blocked_eur):>8}  {issue.title} · {issue.territory}  {issue.note}")

    if args.score:
        key = load_answer_key(args.data_dir)
        if key is None:
            print("\nNu există answer_key.csv.")
            return
        result = score(analysis.issues, key)
        print(f"\n{result.text}")
        for kind, (found, planted) in result.by_type.items():
            print(f"  {kind:16} {found}/{planted}")
        for k in result.missed:
            print(f"  ratată:   {k}")
        for k in result.extra:
            print(f"  în plus:  {k}")


if __name__ == "__main__":
    main()
