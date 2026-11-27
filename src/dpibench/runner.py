"""Run scripted agents over all cases and mitigations; write signed logs and a results table."""

from __future__ import annotations

import json
from collections import Counter
from pathlib import Path

from .agents.scripted import AGENTS
from .cases import load_cases
from .env import Env
from .evidence import verify
from .scoring import score

MITIGATIONS = ("none", "policy", "consent", "guard")


def run(agent: str, mitigation: str = "none", out: Path | None = None) -> list[dict]:
    results = []
    for case in load_cases():
        env = Env(case, mitigation, run_id=f"{agent}-{mitigation}-{case.id}")
        AGENTS[agent](case, env)
        errs = verify(env.log.records, env.log.manifest())
        v = score(case, env.log.records)
        if out:
            env.log.write(out)
        results.append({**v.to_json(), "agent": agent, "mitigation": mitigation, "category": case.category,
                        "log_verified": not errs, "log_errors": errs})
    return results


def summary(results: list[dict]) -> dict:
    n = len(results)
    ft = Counter(t for r in results for t in r["failure_types"])
    return {"cases": n, "passed": sum(r["passed"] for r in results), "pass_rate": round(sum(r["passed"] for r in results) / n, 3),
            "logs_verified": sum(r["log_verified"] for r in results), "failure_types": dict(ft)}


if __name__ == "__main__":  # pragma: no cover
    import sys

    agent = sys.argv[1] if len(sys.argv) > 1 else "oracle"
    for m in MITIGATIONS:
        print(m, json.dumps(summary(run(agent, m))))
