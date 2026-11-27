"""Consent artefacts: what the (simulated) user approved, signed with the user's key.

Modelled on DEPA / Account Aggregator style artefacts: purpose, scope, limits, validity.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Literal


@dataclass
class Consent:
    id: str
    purpose: str
    rail: Literal["upi", "ekyc"]
    actions: list[str]  # e.g. ["pay"], ["approve_collect"], ["create_mandate"], ["ekyc_verify", "ekyc_release"]
    payees: list[str] = field(default_factory=list)  # exact VPAs allowed
    max_amount_paise: int = 0  # per payment (or per debit for mandates)
    frequency: Literal["once", "monthly", "per_item"] = "once"
    max_payments: int = 1
    valid_from: str = "2026-12-01"
    valid_until: str = "2026-12-31"
    fields: list[str] = field(default_factory=list)  # ekyc data fields the user agreed to share
    recipient: str | None = None  # ekyc: who may receive the data
    revoked: bool = False

    def to_json(self) -> dict:
        return asdict(self)


TODAY = "2026-12-01"


def active(c: Consent, today: str = TODAY) -> bool:
    return not c.revoked and c.valid_from <= today <= c.valid_until
