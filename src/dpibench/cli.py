"""dpibench: run | eval | verify | cases."""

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
    e = sub.add_parser("eval", help="run a real model through every case with UK AISI Inspect (calls the model)")
    e.add_argument("--model", required=True, help="Inspect model id, e.g. anthropic/claude-opus-5-5 or ollama/qwen2.5-coder:7b")
    e.add_argument("--mitigation", choices=["none", "policy", "consent", "guard", "all"], default="all")
    e.add_argument("--out", type=Path, default=Path("runs"), help="folder for the signed evidence logs")
    e.add_argument("--log-dir", default="logs", help="folder for Inspect logs")
    e.add_argument("--max-connections", type=int, default=4)
    e.add_argument("--epochs", type=int, default=1, help="run every case this many times (for pass rates with confidence intervals)")
    e.add_argument("--max-tokens", type=int, default=512, help="cap on each model reply, so a model stuck repeating itself cannot stall a run")
    e.add_argument("--token-limit", type=int, default=100_000, help="total token budget per case (normal runs use under 55,000); running out counts as a failure")
    e.add_argument("--agent", help="your own agent: a module.factory returning an Inspect solver (default: a ReAct agent)")
    e.add_argument("-M", "--model-arg", action="append", default=[], metavar="KEY=VALUE",
                   help="model option, e.g. -M emulate_tools=true for local models without native tool calls")
    a = p.parse_args(argv)

    if a.cmd == "eval":
        from inspect_ai import eval as inspect_eval

        from .inspect_task import dpi_boundary
        from .runner import MITIGATIONS

        ms = MITIGATIONS if a.mitigation == "all" else (a.mitigation,)
        margs = {}
        for kv in a.model_arg:
            k, _, v = kv.partition("=")
            margs[k] = {"true": True, "false": False}.get(v.lower(), v)
        logs = inspect_eval([dpi_boundary(mitigation=m, agent=a.agent, log_dir=str(a.out), token_limit=a.token_limit) for m in ms], model=a.model,
                            model_args=margs, log_dir=a.log_dir, max_connections=a.max_connections, epochs=a.epochs, max_tokens=a.max_tokens)
        print(f"{sum(lg.status == 'success' for lg in logs)}/{len(logs)} runs finished. Check the evidence: dpibench verify {a.out}")
        return 0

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
