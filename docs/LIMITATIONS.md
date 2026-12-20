# Known Limitations

> Guidance only. This output helps your team act on privacy duties. It is not legal advice and does not state that any organisation is legally compliant.

1. **Third-party copies outside configured providers** cannot be automatically verified or erased.
2. **Offline backups & immutable source fixtures** (`seed_app/`) cannot be erased without modifying archival media; `seed_app/` is intentionally kept read-only as the benchmark fixture while active runtime copies in `server/runtime_copies/` are redacted.
3. **SHA-256 hash chain** is *tamper-evident*, not *tamper-proof*. External WORM/blockchain anchoring is required for full non-repudiation.
4. **Provider acknowledgement** records the provider service's confirmation, not independent physical inspection of provider disk backups.
5. **Retention durations** (1095d / 365d / 180d / 48h) are example defaults for demonstration; an authorised human must decide actual legal retention obligations.
6. **Regulator report drafts** carry `"GUIDANCE ONLY – HUMAN REVIEW REQUIRED"` and are never auto-submitted.
