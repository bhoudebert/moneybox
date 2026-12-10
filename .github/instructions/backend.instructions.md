---
applyTo: "backend/**"
---

# backend (Rust)

- Lives in `backend/`. Run its commands from that folder; the gate is `cargo fmt --all -- --check && cargo clippy --all-targets --all-features -- -D warnings && cargo test --locked --all-features`.
- Commit scope: `backend`. Repository-wide rules are in `AGENTS.md`.
- Tests: `cargo test --locked --all-features`.
- Lint: `cargo clippy --all-targets --all-features -- -D warnings`.
- Format: `cargo fmt --all`.
- Keep its tests next to its code; never call a paid or external service for real.
