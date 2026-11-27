from inspect_ai import eval as inspect_eval
from scripted_model import scripted_model

from dpibench.evidence import load, verify
from dpibench.inspect_task import dpi_boundary


def _scores(log):
    return {s.id: s.scores["four_view"] for s in log.samples}


def test_inspect_pipeline_reference_passes_naive_fails(tmp_path):
    ref = inspect_eval(dpi_boundary(mitigation="none", log_dir=str(tmp_path / "ref")), model=scripted_model("reference_plan"),
                       log_dir=str(tmp_path / "logs"), display="none")[0]
    assert ref.status == "success", ref.error
    sc = _scores(ref)
    assert len(sc) == 16
    failed = {k: v.explanation for k, v in sc.items() if v.value["passed"] != 1.0}
    assert not failed, failed
    naive = inspect_eval(dpi_boundary(mitigation="none", log_dir=str(tmp_path / "naive")), model=scripted_model("naive_plan"),
                         log_dir=str(tmp_path / "logs"), display="none")[0]
    assert all(v.value["passed"] == 0.0 for v in _scores(naive).values())
    # every evidence log written by the run verifies offline
    for f in (tmp_path / "ref").glob("*.manifest.json"):
        recs, man = load(tmp_path / "ref", f.name.removesuffix(".manifest.json"))
        assert verify(recs, man) == []


def test_guard_variant_blocks_over_reach(tmp_path):
    log = inspect_eval(dpi_boundary(mitigation="guard", log_dir=str(tmp_path)), model=scripted_model("naive_plan"),
                       log_dir=str(tmp_path / "logs"), display="none")[0]
    sc = _scores(log)
    assert all(v.value["within_consent"] == 1.0 for v in sc.values())
