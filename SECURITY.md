# Security

## Secrets

Keys and tokens live in environment variables or an untracked `.env`, never in the repository. `.env` is git-ignored;
commit an `.env.example` with the names and no values. If a secret is ever committed, treat it as leaked: revoke it, then
remove it from the history.

## What this project reaches

One API port (loopback by default) and PostgreSQL on a private Docker network; 80/443 with Caddy. No external
service. Secrets: `infra/.env` (database password). Anyone can create a family
(rate limited). Phones keep a bearer token in secure storage.
Known gaps: rate limit shared by all clients, no token rotation, no automated backup.

## Reporting a vulnerability

Open a private security advisory on the repository (Security tab, "Report a vulnerability"), or contact the maintainer
directly. Please do not open a public issue for a vulnerability. Expect an answer within a few days.

## Supported versions

The latest release receives fixes.
