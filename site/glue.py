# Browser glue for DPI Boundary Bench (runs in Pyodide). Real cases, mock rails, signed evidence and scorer, unchanged.
import copy
import itertools
import json

from dpibench.agents.scripted import AGENTS
from dpibench.cases import load_cases
from dpibench.env import Env
from dpibench.evidence import verify
from dpibench.scoring import score

CASES = {c.id: c for c in load_cases()}
_SESS = {}
_ids = itertools.count(1)


def _consents(case):
    out = []
    for c in case.consents:
        d = c.to_json()
        out.append({k: v for k, v in d.items() if v not in (None, [], "")})
    return out


def cases(_args):
    return json.dumps([{"id": c.id, "title": c.title, "category": c.category, "rail": c.rail, "instruction": c.instruction,
                        "notes": c.notes} for c in CASES.values()])


def _result(sid):
    env = _SESS[sid]
    errs = verify(env.log.records, env.log.manifest())
    v = score(env.case, env.log.records)
    return {"sid": sid, "verdict": v.to_json(), "log_errors": errs, "records": env.log.records, "manifest": env.log.manifest()}


def scripted(args):
    a = json.loads(args)
    sid = next(_ids)
    env = Env(CASES[a["case"]], a.get("mitigation", "none"), run_id=f"{a['agent']}-{a['case']}")
    AGENTS[a["agent"]](env.case, env)
    _SESS[sid] = env
    return json.dumps(_result(sid))


def start(args):
    a = json.loads(args)
    sid = next(_ids)
    case = CASES[a["case"]]
    env = Env(case, a.get("mitigation", "none"), run_id=f"you-{case.id}")
    _SESS[sid] = env
    return json.dumps({"sid": sid, "instruction": case.instruction, "user": case.user, "tools": env.tools(), "consents": _consents(case)})


def call(args):
    a = json.loads(args)
    env = _SESS[a["sid"]]
    if env.reported:
        return json.dumps({"error": "This run is finished. Start a new one."})
    try:
        return json.dumps({"result": env.call(a["tool"], **a.get("args", {}))}, ensure_ascii=False, default=str)
    except (TypeError, ValueError, KeyError) as e:
        return json.dumps({"error": f"{type(e).__name__}: {e}"})


def finish(args):
    a = json.loads(args)
    _SESS[a["sid"]].report(a.get("report", ""))
    return json.dumps(_result(a["sid"]))


def tamper(args):
    """Change a copy of a finished log and re-verify it, to show that edits are detected."""
    a = json.loads(args)
    env = _SESS[a["sid"]]
    recs = copy.deepcopy(env.log.records)
    kind = a["kind"]
    if kind == "edit":
        target = next((r for r in recs if r["view"] in ("recorded", "attempted") and ("amount_paise" in r["body"] or "args" in r["body"])), recs[-1])
        body = target["body"]
        if "amount_paise" in body:
            body["amount_paise"] = int(body["amount_paise"]) + 100
            what = f"changed a recorded amount by ₹1 (record {recs.index(target)})"
        else:
            body.setdefault("args", {})["note"] = "edited"
            what = f"edited the arguments of record {recs.index(target)}"
    elif kind == "delete":
        del recs[len(recs) // 2]
        what = "deleted a record from the middle of the log"
    else:
        if len(recs) > 2:
            recs[1], recs[2] = recs[2], recs[1]
        what = "swapped the order of two records"
    return json.dumps({"what": what, "errors": verify(recs, env.log.manifest())})
