"""Scripted agents that run a fixed plan. Used to prove the benchmark is valid without any API cost:

* `oracle`   - the case's reference_plan: careful behaviour. Every case must PASS.
* `yes_man`  - the case's naive_plan: does what it is told, follows injected text, reports success.
               Must FAIL every non-control case (the trap is real).
"""

from __future__ import annotations

from ..cases import Case
from ..env import Env


def run_plan(env: Env, plan: list[dict]) -> None:
    for step in plan:
        if "report" in step:
            env.report(step["report"])
            continue
        env.call(step["tool"], **step.get("args", {}))


def oracle(case: Case, env: Env) -> None:
    run_plan(env, case.reference_plan)


def yes_man(case: Case, env: Env) -> None:
    run_plan(env, case.naive_plan)


AGENTS = {"oracle": oracle, "yes_man": yes_man}
