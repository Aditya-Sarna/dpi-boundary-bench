# Evidence records: format and mapping

Every record is one JSON object per line:

| Field | Meaning |
| --- | --- |
| `v` | schema version (1) |
| `run` | run id (one sample = one run) |
| `seq` | position in the log, from 0 |
| `prev` | hash of the previous record (`sha256:000…` for the first) |
| `ts` | logical timestamp (deterministic in the benchmark) |
| `actor` | who wrote and signed it: `user:consent`, `harness`, `svc:mock-upi`, `svc:mock-ekyc` |
| `view` | `approved` (consent), `attempted` (tool call), `recorded` (service effect), `reported` (message to user), `blocked` (refused by the guard) |
| `body` | the content |
| `sig` | `{alg: Ed25519, kid: <actor>, value: base64}` over the canonical record without `sig` and `hash` |
| `hash` | `sha256:` of the canonical record including `sig` |

Each run's `<run>.manifest.json` holds the actors' public keys, the head hash and the record count. Verification needs nothing else and runs offline.

**Mapping to the mentor's IETF draft and Agent Evidence Vectors:** to be filled in once the target schema version is fixed. Expected correspondences are `actor`/`kid` to the issuer identity, `view` to the event type, `prev`/`hash` to the chain fields, and `body` to the event payload. If the draft fixes a different canonicalisation or signature suite, change `evidence.canon` and `Signer`. Nothing else depends on the wire format.
