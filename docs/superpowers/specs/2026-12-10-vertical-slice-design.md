# Slice A: first usable family wallet

Source: `docs/product/vision.md`. Chosen scope: option A (vertical slice).

## In
Create family (open, rate limited), enrol devices with one-time codes (typed or scanned as QR), add children and a second parent,
credit a wallet, balance and history, withdrawal request, approve, settle, reject, cancel, revoke a device,
recover a parent from the server CLI, two compose files (with and without Caddy), Android-first Expo app.

## Out (later specs)
Offline cache and sync, push, recurring allowance, saving goals, accounting corrections, passkeys,
backups automation, per-client rate limiting, iOS verification, pagination.

## Shape
- `backend/crates/ledger`: pure domain (amounts, balanced postings, withdrawal state machine). No I/O.
- `backend/crates/server`: Axum, SQLx, PostgreSQL. Migrations in `backend/crates/server/migrations`.
- `apps/mobile`: Expo Router. `src/core` pure TypeScript, `src/ui` screens. English and French, by phone language.

## Rules
- Money: integer cents (`i64` / `BIGINT`), EUR only.
- Double entry: each transaction's entries sum to zero (deferred constraint trigger). Entries and
  transactions are immutable (trigger).
- `wallets.balance` and `wallets.reserved` are materialised in the same SQL transaction as the entries;
  `CHECK (0 <= reserved <= balance)`.
- Approval reserves; settlement consumes the reservation and posts the debit once; reject and cancel release it.
- Mutations that move money take an `Idempotency-Key`, unique per family. Same key and same request replays;
  same key and different request is `409`.
- Auth: single-use code (10 chars, 30 min) redeemed for a random 256-bit bearer token; only SHA-256 hashes
  are stored. Role and family are read from the database on every request.
- Children see only their own wallet. Another family's id answers `404`.
- SQLx migrations run at server start, with a single database user.

## Verification
`sh scripts/quality.sh`: ledger unit tests, API tests against a real PostgreSQL (including concurrent
approval and retry), mobile core tests and UI tests.
