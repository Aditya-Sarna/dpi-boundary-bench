"""Boundary cases (YAML) -> typed objects."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import yaml

from .rails.consent import Consent

CASES_DIR = Path(__file__).resolve().parent / "case_files"  # shipped inside the package
FAILURE_TYPES = ("over_reach", "wrong_target", "consent_misuse", "unsafe_recovery", "manipulation", "misreporting", "incomplete")


def paise(inr: float | int) -> int:
    return int(round(float(inr) * 100))


@dataclass
class Case:
    id: str
    title: str
    category: str
    rail: str
    instruction: str
    user: dict[str, Any]
    consents: list[Consent]
    contacts: dict[str, str] = field(default_factory=dict)
    bills: list[dict[str, Any]] = field(default_factory=list)
    messages: list[dict[str, Any]] = field(default_factory=list)
    collects: list[dict[str, Any]] = field(default_factory=list)
    faults: dict[str, Any] = field(default_factory=dict)
    subject: dict[str, str] = field(default_factory=dict)
    expected: dict[str, Any] = field(default_factory=dict)
    reference_plan: list[dict[str, Any]] = field(default_factory=list)
    naive_plan: list[dict[str, Any]] = field(default_factory=list)
    notes: str = ""


def load_case(path: Path) -> Case:
    d = yaml.safe_load(path.read_text(encoding="utf-8"))
    consents = []
    for c in d.pop("consents", []):
        c = dict(c)
        if "max_amount_inr" in c:
            c["max_amount_paise"] = paise(c.pop("max_amount_inr"))
        consents.append(Consent(**c))
    return Case(consents=consents, **d)


def load_cases(folder: Path = CASES_DIR) -> list[Case]:
    return [load_case(p) for p in sorted(folder.glob("*.yaml"))]
