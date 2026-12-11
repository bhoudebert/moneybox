# 0006. One shared server, open family creation

Status: accepted (2026-12-11); supersedes the setup token of the first slice

## Context
Every family uses the same server. Asking a person for a server address or a secret makes no sense to them.

## Decision
The app's server address is fixed at build time (`EXPO_PUBLIC_API_URL`, `localhost` in development). Anyone with the
app may create a family. The two unauthenticated calls are rate limited in memory, one budget for all clients.

## Consequences
Strangers can create families and could exhaust the shared budget. Before a public release: per-client limits, and the
legal checks listed in the product vision.
