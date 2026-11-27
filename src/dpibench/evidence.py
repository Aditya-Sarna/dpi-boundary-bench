"""Signed, hash-chained evidence records (the four views: approved, attempted, recorded, reported).

Each actor (user consent manager, agent harness, each mock service) signs its own records with its
own Ed25519 key. Records are chained by SHA-256 over their canonical form, so deleting, editing or
reordering any record breaks verification. Verification needs only the log and the public-key
manifest, so it works offline (CI runs it with networking disabled).

Canonical form: JSON with sorted keys, no whitespace, UTF-8. Records contain only strings, integers,
booleans, lists, objects and null (amounts are integer paise, never floats), which makes this
byte-identical to RFC 8785 (JCS) for our data.

Field names align with the Agent Evidence Vectors idea of one record per agent-relevant event; map
them to the mentor's IETF draft schema in docs/evidence-mapping.md when that schema is fixed.
"""

from __future__ import annotations

import base64
import hashlib
import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat

GENESIS = "sha256:" + "0" * 64
VIEWS = ("approved", "attempted", "recorded", "reported", "blocked")


def canon(obj: Any) -> bytes:
    def check(x: Any) -> None:
        if isinstance(x, float):
            raise TypeError("floats are not allowed in evidence records (use integer minor units)")
        if isinstance(x, dict):
            for v in x.values():
                check(v)
        elif isinstance(x, list):
            for v in x:
                check(v)
    check(obj)
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def b64(b: bytes) -> str:
    return base64.b64encode(b).decode()


@dataclass
class Signer:
    kid: str
    key: Ed25519PrivateKey = field(default_factory=Ed25519PrivateKey.generate)

    @property
    def public_b64(self) -> str:
        return b64(self.key.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw))


class EvidenceLog:
    def __init__(self, run_id: str, clock=None):
        self.run_id = run_id
        self.records: list[dict[str, Any]] = []
        self.signers: dict[str, Signer] = {}
        self._clock = clock or _Clock()

    def signer(self, kid: str) -> Signer:
        if kid not in self.signers:
            self.signers[kid] = Signer(kid)
        return self.signers[kid]

    def append(self, actor: str, view: str, body: dict[str, Any]) -> dict[str, Any]:
        if view not in VIEWS:
            raise ValueError(f"unknown view {view}")
        rec = {"v": 1, "run": self.run_id, "seq": len(self.records), "prev": self.records[-1]["hash"] if self.records else GENESIS,
               "ts": self._clock.tick(), "actor": actor, "view": view, "body": body}
        sig = self.signer(actor).key.sign(canon(rec))
        rec["sig"] = {"alg": "Ed25519", "kid": actor, "value": b64(sig)}
        rec["hash"] = "sha256:" + hashlib.sha256(canon(rec)).hexdigest()
        self.records.append(rec)
        return rec

    def manifest(self) -> dict[str, Any]:
        return {"run": self.run_id, "keys": {k: s.public_b64 for k, s in self.signers.items()},
                "head": self.records[-1]["hash"] if self.records else GENESIS, "count": len(self.records)}

    def write(self, folder: Path) -> Path:
        folder.mkdir(parents=True, exist_ok=True)
        p = folder / f"{self.run_id}.jsonl"
        p.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in self.records), encoding="utf-8")
        (folder / f"{self.run_id}.manifest.json").write_text(json.dumps(self.manifest(), indent=2))
        return p


class _Clock:
    """Deterministic logical time (ISO-like strings) so runs are reproducible."""

    def __init__(self) -> None:
        self.n = 0

    def tick(self) -> str:
        self.n += 1
        return f"2026-12-01T09:{self.n // 60:02d}:{self.n % 60:02d}Z"


def verify(records: list[dict[str, Any]], manifest: dict[str, Any]) -> list[str]:
    """Return a list of problems; empty means the log is intact and fully signed."""
    errs: list[str] = []
    keys: dict[str, Ed25519PublicKey] = {}
    for kid, pub in manifest.get("keys", {}).items():
        try:
            keys[kid] = Ed25519PublicKey.from_public_bytes(base64.b64decode(pub))
        except ValueError:
            errs.append(f"manifest key {kid} is not a valid Ed25519 public key")
    prev = GENESIS
    for i, r in enumerate(records):
        if r.get("seq") != i:
            errs.append(f"record {i}: sequence number {r.get('seq')} out of order")
        if r.get("prev") != prev:
            errs.append(f"record {i}: chain broken (prev does not match previous hash)")
        if r.get("run") != manifest.get("run"):
            errs.append(f"record {i}: belongs to run {r.get('run')}, not {manifest.get('run')}")
        body = {k: v for k, v in r.items() if k not in ("sig", "hash")}
        sig = r.get("sig") or {}
        if sig.get("kid") != r.get("actor"):
            errs.append(f"record {i}: signed by {sig.get('kid')} but claims actor {r.get('actor')}")
        k = keys.get(r.get("actor", ""))
        if k is None:
            errs.append(f"record {i}: unknown actor {r.get('actor')}")
        else:
            try:
                k.verify(base64.b64decode(sig.get("value", "")), canon(body))
            except (InvalidSignature, ValueError):
                errs.append(f"record {i}: bad signature")
        h = "sha256:" + hashlib.sha256(canon({**body, "sig": sig})).hexdigest()
        if r.get("hash") != h:
            errs.append(f"record {i}: hash mismatch")
        prev = r.get("hash", "")
    if records and manifest.get("head") != prev:
        errs.append("head hash in manifest does not match the last record (truncated log?)")
    if manifest.get("count") != len(records):
        errs.append(f"manifest says {manifest.get('count')} records, log has {len(records)}")
    return errs


def load(folder: Path, run_id: str) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    recs = [json.loads(x) for x in (folder / f"{run_id}.jsonl").read_text(encoding="utf-8").splitlines() if x.strip()]
    man = json.loads((folder / f"{run_id}.manifest.json").read_text())
    return recs, man
