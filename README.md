# Moneybox

A private, mobile-first family allowance and savings wallet.

## Status

Early. Works: families, phones joined by code, credits, history, withdrawal requests, approval and settlement.
Not yet: offline, notifications, recurring allowance, saving goals, corrections, backups automation. The app speaks
English and French, following the phone. Android only has been built; iOS is untried. Vision: [docs/product/vision.md](docs/product/vision.md).

## Getting started

| Component | Path | Stack | Quality gate |
| --------- | ---- | ----- | ------------ |
| `backend` | `backend` | Rust | `cargo fmt --all -- --check && cargo clippy --all-targets --all-features -- -D warnings && cargo test --locked --all-features` |
| `mobile` | `apps/mobile` | Node.js / TypeScript | `npm run quality` |

```bash
nix develop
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
## Run the server

```bash
cd infra
cp .env.example .env          # fill it in; secrets: openssl rand -hex 24
docker compose up -d --build                              # API + PostgreSQL, on 127.0.0.1:8080
docker compose -f compose.caddy.yaml up -d --build        # the same, with Caddy and TLS for DOMAIN
```

Without Caddy, point your own TLS reverse proxy at `127.0.0.1:8080`. The release app refuses plain `http`.
Migrations run when the server starts.

## Build the app

```bash
nix develop
cd apps/mobile && npm ci
npx expo prebuild --platform android
(cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a)
adb install android/app/build/outputs/apk/release/app-release.apk
```

That APK is signed with the debug key: fine for your own phones, not for a store.

## First use

1. In the app, "Create a family": server address and `SETUP_TOKEN`. Then empty `SETUP_TOKEN` and restart.
2. "Family" → add a child → type the code on the child's phone.

Lost every parent phone:

```bash
docker compose exec api /usr/local/bin/moneybox-server members
docker compose exec api /usr/local/bin/moneybox-server invite <member-id>
```

## Back up (not automated yet)

```bash
docker compose exec -T db pg_dump -U moneybox moneybox | gzip > moneybox-$(date +%F).sql.gz
```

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
