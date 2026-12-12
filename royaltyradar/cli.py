"""H8 checkpoint in the terminal: files in, problems and the total out.

    python -m royaltyradar data/
"""

import argparse

from .loader import load_dir


def main() -> None:
    parser = argparse.ArgumentParser(prog="royaltyradar")
    parser.add_argument("data_dir", nargs="?", default="data")
    args = parser.parse_args()

    frames = load_dir(args.data_dir)
    for name, df in frames.items():
        print(f"{name}: {len(df)} rows")

    # TODO(H7-H8): matching -> diagnose -> estimate, then print
    # "X € blocați, în țările A, B" and the issue list.


if __name__ == "__main__":
    main()
