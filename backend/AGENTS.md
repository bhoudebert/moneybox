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

<!-- What a newcomer would get wrong in this component: layering, error handling, naming, what must never be done. -->

- Commit scope: `backend`.
- Keep this component's tests next to its code; never call a paid or external service for real.
