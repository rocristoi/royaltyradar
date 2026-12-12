"""H8 checkpoint in the terminal: files in, problems and the total out.

    python -m royaltyradar data/            # summary + top 10
    python -m royaltyradar data/ --score    # + "X of Y" against answer_key.csv
    python -m royaltyradar data/ --offline  # Claude only from the cache
"""

from __future__ import annotations

import argparse
import os

from .diagnose import COUNTRY, fmt_int
from .schema import ErrorType


def eur(x: float) -> str:
    return f"€{fmt_int(round(x))}"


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
        print(f"{name}: {len(df)} rows")
    for warning in validate(frames):
        print(f"  ! {warning}")

    analysis = analyze(frames)
    if analysis.pending:
        print(f"\nNext step to implement: {analysis.pending}")
        return

    print("\nMatches (rows linked to the catalog, per tier):")
    for table, counts in analysis.matches.stats.items():
        print(f"  {table:14} " + " · ".join(f"{m} {n}" for m, n in counts.items()))
    print(f"  unmatched streams (black box): {fmt_int(analysis.matches.unmatched_streams)}")

    print(f"\n{analysis.headline}\n")
    for _, row in analysis.by_territory.iterrows():
        print(f"  {row['territory']}  {COUNTRY.get(row['territory'], ''):10} {eur(row['blocked_eur']):>10}"
              f"   {row['issues']} issues")

    print(f"\nTop {args.top} issues, by money:")
    for i, issue in enumerate(analysis.issues[: args.top], 1):
        sev = ErrorType(issue.error_type).severity.value
        print(f"  {i:2}. {sev} {eur(issue.blocked_eur):>8}  {issue.title} · {issue.territory}  {issue.note}")

    if args.score:
        key = load_answer_key(args.data_dir)
        if key is None:
            print("\nNo answer_key.csv.")
            return
        result = score(analysis.issues, key)
        print(f"\n{result.text}")
        for kind, (found, planted) in result.by_type.items():
            print(f"  {kind:16} {found}/{planted}")
        for k in result.missed:
            print(f"  missed:   {k}")
        for k in result.extra:
            print(f"  extra:    {k}")
        if not result.perfect:
            raise SystemExit(1)  # the H8 checkpoint fails on a miss or a false alarm


if __name__ == "__main__":
    main()
