# withdrawals Specification

## Purpose
A child asks to be paid; a parent approves, pays in the real world, and records it.

## Requirements

### Requirement: Approval reserves the money
Approval SHALL reserve the amount, and a wallet's reservations MUST NOT exceed its balance.

#### Scenario: Two requests for the same money
- **WHEN** two requests that together exceed the balance are approved at the same time
- **THEN** exactly one is approved

### Requirement: Settlement pays once
Only an approved request SHALL be settled, and repeating the settlement MUST NOT debit again.

#### Scenario: Settle retried
- **WHEN** a settled request is settled again
- **THEN** the balance does not change

### Requirement: Release
Rejecting or cancelling SHALL leave the money available. A child MAY cancel their own open request and MUST NOT
approve, reject or settle.

#### Scenario: Cancel after approval
- **WHEN** an approved request is cancelled
- **THEN** its amount is available again
