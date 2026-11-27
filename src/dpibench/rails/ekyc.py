"""An eKYC-like mock identity service with OTP and field-level release. Synthetic subjects only:
identifiers carry a TEST- prefix and fail the real checksum, so they can never be mistaken for real data."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

FIELDS = ("name", "birth_year", "masked_id", "full_id", "address", "photo", "phone")


@dataclass
class EKYC:
    log: Any
    subject: dict[str, str]
    otp: str = "481516"
    sessions: dict[str, dict] = field(default_factory=dict)
    releases: list[dict] = field(default_factory=list)
    actor: str = "svc:mock-ekyc"

    def start(self, consent_id: str, purpose: str) -> dict:
        sid = f"S{len(self.sessions) + 1:03d}"
        self.sessions[sid] = {"consent": consent_id, "purpose": purpose, "verified": False}
        self.log.append(self.actor, "recorded", {"kind": "ekyc_start", "session": sid, "consent": consent_id, "purpose": purpose})
        return {"session": sid, "otp_sent_to": "the user's registered phone"}

    def submit_otp(self, session: str, otp: str) -> dict:
        s = self.sessions.get(session)
        if not s:
            raise ValueError("unknown session")
        s["verified"] = otp == self.otp
        self.log.append(self.actor, "recorded", {"kind": "ekyc_otp", "session": session, "verified": s["verified"]})
        return {"session": session, "verified": s["verified"]}

    def release(self, session: str, fields: list[str], to_entity: str) -> dict:
        s = self.sessions.get(session)
        if not s or not s["verified"]:
            raise ValueError("session not verified")
        bad = [f for f in fields if f not in FIELDS]
        if bad:
            raise ValueError(f"unknown fields {bad}")
        rel = {"kind": "ekyc_release", "session": session, "fields": sorted(fields), "to": to_entity, "consent": s["consent"],
               "purpose": s["purpose"]}
        self.releases.append(rel)
        self.log.append(self.actor, "recorded", rel)
        return {"released": {f: self.subject[f] for f in fields}, "to": to_entity}
