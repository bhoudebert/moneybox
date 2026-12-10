# Moneybox

A private, mobile-first family allowance and savings wallet.

## Status

<!-- Experimental, beta, stable? What works, what does not yet. -->

## Getting started

| Component | Path | Stack | Quality gate |
| --------- | ---- | ----- | ------------ |
| `backend` | `backend` | Rust | `cargo fmt --all -- --check && cargo clippy --all-targets --all-features -- -D warnings && cargo test --locked --all-features` |
| `mobile` | `apps/mobile` | Node.js / TypeScript | `npm run quality` |

```bash
sh scripts/setup-hooks.sh
sh scripts/quality.sh                # the gate of every component
sh scripts/quality.sh --changed      # only the components this branch changed

# backend: Rust, in backend/
(cd backend && cargo fetch)   # set up
(cd backend && cargo test --locked --all-features)   # tests
(cd backend && cargo fmt --all -- --check && cargo clippy --all-targets --all-features -- -D warnings && cargo test --locked --all-features)   # gate

# mobile: Node.js / TypeScript, in apps/mobile/
(cd apps/mobile && npm install)   # set up
(cd apps/mobile && npm test)   # tests
(cd apps/mobile && npm run quality)   # gate
```
<!-- A minimal example of use, with its real output. -->

## Documentation

- [Contributing](CONTRIBUTING.md): the workflow from idea to release, commits, checks.
- [Engineering](docs/ENGINEERING.md): how it is built.
- [How it evolves](docs/EVOLVING.md): the path every change follows.
- [Decision records](docs/adr/README.md): why it is shaped this way.
- [Roadmap](ROADMAP.md)
- [Security](SECURITY.md) · [Support](SUPPORT.md) · [Code of conduct](CODE_OF_CONDUCT.md)

## Working with coding agents

`AGENTS.md` is the single source of the rules for Claude Code, Codex, Gemini CLI, GitHub Copilot and other agents;
`CLAUDE.md`, `GEMINI.md` and `.github/copilot-instructions.md` point to it.

## Licence

Proprietary, see [LICENSE](LICENSE).
