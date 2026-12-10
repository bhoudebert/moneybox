# Engineering

How Moneybox is built. Keep this page true: update it in the same pull request as an architectural change.

## Overview

The phone app talks HTTPS to one Rust binary (Axum), which keeps everything in PostgreSQL. The server is the only
authority on money; the app shows what it answers.

```
phone (Expo) --HTTPS--> reverse proxy (Caddy or yours) --> moneybox-server --> PostgreSQL
```

## Layout

| Component | Path | Stack | Quality gate |
| --------- | ---- | ----- | ------------ |
| `backend` | `backend` | Rust | `cargo fmt --all -- --check && cargo clippy --all-targets --all-features -- -D warnings && cargo test --locked --all-features` |
| `mobile` | `apps/mobile` | Node.js / TypeScript | `npm run quality` |

Shared rules, hooks and CI live at the root; each component owns its code, tests, dependencies and toolchain pin. `docs/`
holds this page, the workflow (EVOLVING.md) and the decision records (adr/).

## Key decisions

The reasons live in [`docs/adr/`](adr/README.md). The ones that shape everything else:

- [0001](adr/0001-record-architecture-decisions.md) Record architecture decisions
- [0002](adr/0002-conventional-commits-and-automated-releases.md) Conventional Commits and automated releases
- [0003](adr/0003-one-agent-instruction-file.md) One agent instruction file for every agent
- [0004](adr/0004-rust-modular-monolith-and-sql-ledger.md) A Rust monolith with the ledger in PostgreSQL
- [0005](adr/0005-device-tokens-from-single-use-codes.md) Device tokens from single-use codes

## Rules the code enforces

- Entries of a transaction sum to zero; the ledger is immutable (triggers).
- `0 <= reserved <= balance` per wallet (`CHECK`).
- One settlement per withdrawal (unique `withdrawal_id`); one credit per idempotency key (unique).
- Permissions and family isolation: every handler, covered by `crates/server/tests/api.rs`.

## Quality gate

`sh scripts/quality.sh` runs everything CI runs. The pull request checks are required on `main`.

## External services

None yet. Expo push will be the first.
