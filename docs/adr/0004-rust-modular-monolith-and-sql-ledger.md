# 0004. A Rust monolith with the ledger in PostgreSQL

Status: accepted (2026-12-10)

## Context
Money owed to children must stay exact under retries and concurrent phones, on a small VPS.

## Decision
One Axum binary (API, `migrate`, recovery commands) and PostgreSQL. A double-entry ledger; invariants are enforced by
the database (constraint and immutability triggers, `CHECK` on wallets), not only by code. Runtime role without
ownership. `rustls`, no OpenSSL.

## Consequences
No second service to run. Corrections need a reversing transaction (not built yet). Workers for push and allowances
will join the same binary.
