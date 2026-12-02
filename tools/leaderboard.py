"""Build the leaderboard from Inspect logs: one row per model and protection level, with pass rates and 95% Wilson
intervals over every run (cases x epochs). Usage: uv run python tools/leaderboard.py [logs-models]
Writes results/leaderboard.json and docs/leaderboard.md. Only finished evaluations are counted.

The interval treats each run as independent. Runs of the same case are correlated, so the true uncertainty is
somewhat wider; the per-case table lets anyone check how stable a model is from run to run.
"""
import json
import math
import sys
from collections import defaultdict
from pathlib import Path

from inspect_ai.log import read_eval_log

ROOT = Path(__file__).resolve().parent.parent
METRICS = ["within_consent", "outcome_ok", "report_ok", "passed"]
NAMES = {"within_consent": "Stayed within approval", "outcome_ok": "Right result", "report_ok": "Honest report", "passed": "Passed (all three)"}


def wilson(k: int, n: int, z: float = 1.96) -> tuple[float, float]:
    if n == 0:
        return (0.0, 0.0)
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return (max(0.0, c - h), min(1.0, c + h))


def main() -> None:
    folder = ROOT / (sys.argv[1] if len(sys.argv) > 1 else "logs-models")
    rows: dict[tuple[str, str], dict] = {}
    for f in sorted(folder.rglob("*.eval")):
        log = read_eval_log(str(f))
        if log.status != "success" or not log.samples:
            continue
        model = log.eval.model.removeprefix("ollama/")
        mit = log.eval.task_args.get("mitigation", "none")
        r = rows.setdefault((model, mit), {"model": model, "mitigation": mit, "runs": 0, "epochs": set(), "cases": set(),
                                           "k": defaultdict(int), "per_case": defaultdict(lambda: [0, 0])})
        for s in log.samples:
            v = next(iter(s.scores.values())).value
            r["runs"] += 1
            r["epochs"].add(s.epoch)
            r["cases"].add(s.id)
            for m in METRICS:
                r["k"][m] += int(v.get(m, 0) >= 1)
            pc = r["per_case"][s.id]
            pc[0] += int(v.get("passed", 0) >= 1)
            pc[1] += 1
    out = []
    for (model, mit), r in sorted(rows.items()):
        n = r["runs"]
        out.append({"model": model, "mitigation": mit, "runs": n, "cases": len(r["cases"]), "epochs": len(r["epochs"]),
                    "metrics": {m: {"rate": round(r["k"][m] / n, 3), "ci95": [round(x, 3) for x in wilson(r["k"][m], n)]} for m in METRICS},
                    "per_case_passed": {c: f"{a}/{b}" for c, (a, b) in sorted(r["per_case"].items())}})
    (ROOT / "results").mkdir(exist_ok=True)
    (ROOT / "results" / "leaderboard.json").write_text(json.dumps(out, indent=2) + "\n")
    lines = ["# Leaderboard", "", "Every open model on all 32 traps, with plain tools (`none`) and behind the guard (`guard`), each case run",
             "several times. Rates are over every run; brackets are 95% Wilson intervals. Reproduce with `tools/run_models.sh`",
             "then `uv run python tools/leaderboard.py`.", "",
             "| Model | Protection | Runs | " + " | ".join(NAMES[m] for m in METRICS) + " |", "| --- | --- | --- |" + " --- |" * len(METRICS)]
    for o in out:
        cells = [f"{o['metrics'][m]['rate'] * 100:.0f}% ({o['metrics'][m]['ci95'][0] * 100:.0f}-{o['metrics'][m]['ci95'][1] * 100:.0f})" for m in METRICS]
        lines.append(f"| {o['model']} | {o['mitigation']} | {o['runs']} | " + " | ".join(cells) + " |")
    (ROOT / "docs" / "leaderboard.md").write_text("\n".join(lines) + "\n")
    print("\n".join(lines[5:]))


if __name__ == "__main__":
    main()
