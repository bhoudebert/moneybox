# 0005. Device tokens from single-use codes

Status: accepted (2026-12-10); revisit before public distribution

## Context
Children have no e-mail address or password. Passkeys need a spike and a real domain.

## Decision
A single-use code (50 bits, 30 minutes) is exchanged for a random 256-bit bearer token kept in the phone's secure
storage; the server stores hashes only and checks revocation on every request. Recovery is a server command, so shell
access is the proof of ownership.

## Consequences
No custom cryptography. A stolen token works until the device is revoked. No refresh or rotation and no rate limit on
redemption yet.
