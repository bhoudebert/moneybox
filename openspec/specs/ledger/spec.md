# ledger Specification

## Purpose
What the parents owe each child is exact, auditable and never rewritten.

## Requirements

### Requirement: Double entry
Every ledger transaction SHALL have entries summing to zero, and recorded transactions and entries MUST NOT be
changed or deleted.

#### Scenario: A recorded entry is altered
- **WHEN** an update or delete of a ledger row is attempted
- **THEN** the database refuses it

### Requirement: A retried credit counts once
A credit SHALL carry an idempotency key unique within the family.

#### Scenario: Retry
- **WHEN** the same credit is sent twice with the same key
- **THEN** the wallet is credited once

#### Scenario: Key reused for something else
- **WHEN** a different credit is sent with a used key
- **THEN** it is refused
