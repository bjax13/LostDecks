"""CLI entrypoints."""

from __future__ import annotations

import argparse
import logging
import sys
from pathlib import Path

from photo_scan_eval.embeddings.base import get_model
from photo_scan_eval.eval_run import print_eval_summary, run_eval, write_eval_json
from photo_scan_eval.recrop_pins import recrop_catalog_pins
from photo_scan_eval.safe_paths import resolve_safe_output_dir

_PKG_ROOT = Path(__file__).resolve().parents[1]


def _default_repo_root() -> Path:
    return _PKG_ROOT.parents[1]


def recrop_catalog_pins_main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Re-crop catalog pin WebPs for Phase 0 references.")
    p.add_argument(
        "--repo-root",
        type=Path,
        default=_default_repo_root(),
        help="LostDecks repository root",
    )
    p.add_argument(
        "--out-dir",
        type=Path,
        default=_PKG_ROOT / "data/recropped",
        help="Output directory (gitignored)",
    )
    p.add_argument("--size", type=int, default=512, help="Output square size in pixels")
    args = p.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
    try:
        safe_out = resolve_safe_output_dir(args.out_dir, args.repo_root.expanduser().resolve())
    except ValueError as exc:
        print(exc, file=sys.stderr)
        return 1
    paths = recrop_catalog_pins(args.repo_root, out_dir=safe_out, size=args.size)
    print(f"Wrote {len(paths)} crops to {safe_out}")
    return 0


def run_eval_main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Embedding retrieval eval (top-1 / top-3).")
    p.add_argument("--photos-dir", type=Path, required=True)
    p.add_argument(
        "--models",
        default="mock",
        help="Comma-separated model ids: dinov2-small, siglip2-base, mock",
    )
    p.add_argument("--report-json", type=Path, default=None)
    args = p.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")

    summaries: list[dict] = []
    for model_id in [m.strip() for m in args.models.split(",") if m.strip()]:
        model = get_model(model_id)
        payload = run_eval(model, args.photos_dir)
        print_eval_summary(payload)
        summaries.append(payload)
        print()

    if args.report_json:
        if len(summaries) == 1:
            write_eval_json(summaries[0], args.report_json)
        else:
            write_eval_json({"models": summaries}, args.report_json)
    return 0


def main() -> int:
    import sys

    if len(sys.argv) > 1 and sys.argv[1] == "recrop-pins":
        return recrop_catalog_pins_main(sys.argv[2:])
    return run_eval_main()


if __name__ == "__main__":
    raise SystemExit(main())