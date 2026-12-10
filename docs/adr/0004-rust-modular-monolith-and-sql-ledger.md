# 0004. A Rust monolith with the ledger in PostgreSQL

Status: accepted (2026-12-10)

## Context
Money owed to children must stay exact under retries and concurrent phones, on a small VPS.

## Decision
One Axum binary (API, recovery commands) and PostgreSQL. SQLx migrations run when the server starts. A double-entry ledger; invariants are enforced by
the database (constraint and immutability triggers, `CHECK` on wallets), not only by code. One database user. `rustls`, no OpenSSL.

## Consequences
No second service or manual migration step. The server owns the schema, so a compromised server could also remove
the triggers; a separate runtime role was set aside for simplicity. Corrections need a reversing transaction (not built yet). Workers for push and allowances
will join the same binary.
