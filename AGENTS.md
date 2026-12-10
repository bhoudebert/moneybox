# Working in this repository

Read this before changing anything. It applies to people and to coding agents
(Claude Code, Codex, Gemini CLI, GitHub Copilot, others) alike: this file is the
single source of the rules, and `CLAUDE.md`, `GEMINI.md` and
`.github/copilot-instructions.md` only point here.

## What this is

Moneybox: A private, mobile-first family allowance and savings wallet.

`README.md` explains the product, `CONTRIBUTING.md` how to contribute,
`docs/ENGINEERING.md` how it is built, `docs/EVOLVING.md` the path every change
follows from idea to release, and `docs/adr/` why it is shaped this way.

## Components

| Component | Path | Stack | Quality gate |
| --------- | ---- | ----- | ------------ |
| `backend` | `backend` | Rust | `cargo fmt --all -- --check && cargo clippy --all-targets --all-features -- -D warnings && cargo test --locked --all-features` |
| `mobile` | `apps/mobile` | Node.js / TypeScript | `npm run quality` |

Each component has its own `AGENTS.md` in its folder with its commands and conventions; an agent working inside a
component reads that file too, and the rules below hold everywhere. A change that spans components says so in its commit
scope or its pull request, and each component's gate must pass.

## Rules

1. **Branch, then pull request.** Never commit to `main`. Branch names:
   `feat/...`, `fix/...`, `docs/...`, `build/...`, `ci/...`, `chore/...`.
2. **Conventional Commits, strictly.** `<type>(<scope>): <subject>` with the
   types `feat`, `fix`, `perf`, `refactor`, `docs`, `test`, `build`, `ci`,
   `chore`, `style`, `revert`; kebab-case scope; imperative subject; header at
   most 100 characters, body lines at most 120; one concern per commit. The
   commit-msg hook and CI reject anything else (`CONTRIBUTING.md`, "Commits").
3. **Decide before coding when the shape of the system changes.** A new
   dependency, data store, service, or a rule that cuts across features gets a
   decision record in `docs/adr/` (read the existing ones first).
4. **Tests with the code.** Deterministic logic gets unit tests; tests never call
   a paid or external service for real.
5. **Quality gate before pushing:** `sh scripts/quality.sh` must pass.
6. **Docs with the change.** The README when the overview changes,
   `docs/ENGINEERING.md` when the architecture changes, `ROADMAP.md` when an
   idea is done or added, a decision record in `docs/adr/` for a significant
   architectural choice (a record is superseded, never rewritten).
7. **Pull request** with the template: summary, decision and spec, what was
   verified, what was not. The maintainer reviews and merges.
8. **No attribution trailers** or generated-by footers in commits, pull request
   descriptions or comments.

## Starting and delivering a change

Before the first edit of any task, **including running a tool that writes files** (a generator, a formatter, an upgrade
command), look at where you are:

1. Run `git branch --show-current`.
2. **On `main`**: do not edit there. Update it (`git pull --ff-only`), create a branch from it named
   `<type>/<short-topic>` (`feat/`, `fix/`, `docs/`, `chore/`, ...), tell the user its name, and go on. Do not ask first:
   starting a branch is part of the task. Uncommitted changes you find come along to the new branch; say so.
3. **On another branch**: ask once, "You are on `<branch>`: is this the right place for this change, or should I start a new
   branch from `main`?", and keep the answer for the whole task. Do not ask when the user already said where to
   work, or when the change plainly continues the pull request of this branch.

When the work is done and the gate passes: commit (one concern per commit), push **the branch**, never `main`, open the pull
request with the template (`gh pr create`), report its URL, and stop. Never merge it.
**Stage only the files of your task**: `git add <paths>`, never `git add -A` or `git commit -a`. Anything else in the working
tree is not yours: leave it, and mention it to the user.

Git refuses a commit on `main` and a push to it (`ALLOW_DEFAULT_BRANCH=1` for the rare exception), but that is a backstop: by
then the edit is already done. The check above comes first.

## How an agent works here

- **Smallest change that solves the request.** Do not refactor, rename or
  "improve" what was not asked. Say what you noticed and let the owner decide.
- **Verify, then claim.** Run the gate and the relevant tests; report what
  passed, what failed and what you did not run, with the output. Never write
  "done" for something unverified.
- **Ask before anything hard to reverse or visible to others**: pushing to
  `main`, force-pushing, merging, deleting, publishing, spending money, changing
  settings. Pushing your own branch and opening its pull request is part of the
  task (see above), not something to ask about. Approval for one action is not
  approval for the next.
- **Secrets stay secret.** Never read, print, log or commit `.env`, keys or
  tokens. Tests run without real credentials.
- **Hooks and CI are the rules, not obstacles.** Never skip a hook
  (`--no-verify`) or weaken a check to get green; fix the cause, or say why a
  rule should change and propose that in its own pull request.
- **Do not merge your own pull request**, and do not rewrite shared history.
- **Leave a trail.** When a choice was non-obvious, put the reason in the
  commit body or a decision record, not only in a chat.

## Code conventions

- Money is integer cents everywhere (`i64`, `BIGINT`). Never a float.
- A balance changes only in `backend/crates/server/src/money.rs`, in the same SQL transaction as its ledger entries.
  The ledger is never updated or deleted.
- Every query is scoped by the caller's `family_id`; something the caller may not see answers 404.
- A schema change is a new file in `backend/crates/server/migrations/`; never edit a released one.

- Stacks and layout: see the components table above; each component keeps its own tests next to its code.
- Commit scopes are the component names (`feat(api): ...`), or `deps`, `docs`, `ci`, `release` for the rest.

## Useful commands

```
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
sh scripts/setup-hooks.sh   # install the git hooks (once per clone)
nix develop              # the toolchains of every component (or direnv allow)
```
