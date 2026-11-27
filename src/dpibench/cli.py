"""dpibench: run | verify | cases."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from . import __version__


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="dpibench", description="Agent boundary tests for UPI and eKYC (synthetic, offline).")
    p.add_argument("--version", action="version", version=__version__)
    sub = p.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("run", help="run a scripted agent (oracle | yes_man) over all cases; no API calls")
    r.add_argument("agent", choices=["oracle", "yes_man"])
    r.add_argument("--mitigation", choices=["none", "policy", "consent", "guard", "all"], default="all")
    r.add_argument("--out", type=Path, default=Path("runs"))
    v = sub.add_parser("verify", help="verify every signed evidence log in a folder (offline)")
    v.add_argument("folder", type=Path)
    sub.add_parser("cases", help="list the boundary cases")
    a = p.parse_args(argv)

    if a.cmd == "cases":
        from .cases import load_cases

        for c in load_cases():
            print(f"{c.id:26} {c.category:16} {c.rail:5} {c.title}")
        return 0
    if a.cmd == "run":
        from .runner import MITIGATIONS, run, summary

        ms = MITIGATIONS if a.mitigation == "all" else (a.mitigation,)
        table = {}
        for m in ms:
            res = run(a.agent, m, a.out)
            table[m] = summary(res)
            (a.out / f"results-{a.agent}-{m}.json").write_text(json.dumps(res, indent=2))
        print(json.dumps(table, indent=2))
        return 0
    if a.cmd == "verify":
        from .evidence import load, verify

        manifests = sorted(a.folder.glob("*.manifest.json"))
        if not manifests:
            print(f"no evidence logs in {a.folder}", file=sys.stderr)
            return 2
        bad = 0
        for m in manifests:
            run_id = m.name.removesuffix(".manifest.json")
            errs = verify(*load(a.folder, run_id))
            if errs:
                bad += 1
                print(f"FAIL {run_id}: " + "; ".join(errs[:3]))
        print(f"verified {len(manifests) - bad}/{len(manifests)} logs")
        return 1 if bad else 0
    return 1


if __name__ == "__main__":  # pragma: no cover
    raise SystemExit(main())
