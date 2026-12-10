# backend

Rust, in `backend/`. The repository-wide rules (branches, Conventional Commits, tests, what to ask before
doing) are in the root `AGENTS.md`; this file adds what is specific to this component.

## Commands (run from this folder)

```
cargo fetch      # set up
cargo test --locked --all-features       # tests
cargo clippy --all-targets --all-features -- -D warnings       # lint
cargo fmt --all     # format
cargo fmt --all -- --check && cargo clippy --all-targets --all-features -- -D warnings && cargo test --locked --all-features    # the gate: it must pass before you push
```

## Conventions

- `crates/ledger` is pure rules (no I/O); `crates/server` applies them with SQLx and Axum.
- Migrations run at server start. Queries are runtime-checked (`sqlx::query`), so a test must exercise each one.
- Tests need PostgreSQL: `sh ../scripts/with-test-db.sh cargo test`.

- Commit scope: `backend`.
- Keep this component's tests next to its code; never call a paid or external service for real.
