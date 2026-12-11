# enrolment Specification

## Purpose
Phones join a family without passwords or e-mail addresses.

## Requirements

### Requirement: Single-use codes
A parent SHALL add a phone with a code valid 30 minutes and usable once.

#### Scenario: Scanned code
- **WHEN** the new phone scans the QR code of an invitation
- **THEN** it joins as with the typed code, and any other QR code is ignored

#### Scenario: Code used twice
- **WHEN** a redeemed code is sent again
- **THEN** it is refused

### Requirement: Revocation
A parent SHALL be able to revoke a device, effective on its next request, except the device in hand.

#### Scenario: Revoked phone
- **WHEN** a revoked device calls the server
- **THEN** it is refused

### Requirement: Isolation
A member MUST NOT see or change another family's data, and a child MUST NOT see another child's wallet.

#### Scenario: Foreign wallet
- **WHEN** a wallet id of another family is requested
- **THEN** the answer is "not found"

### Requirement: Open creation, throttled
Anyone SHALL be able to create a family on the shared server. Creating a family and redeeming a code MUST be rate
limited.

#### Scenario: Guessing codes
- **WHEN** codes are tried faster than the limit
- **THEN** the server answers "too many requests"

### Requirement: Removing a member
A parent SHALL be able to remove another member, and MUST NOT be able to remove themselves. The removed member's
phones lose access, their wallet is closed and its history is kept. The parent MUST be told what is still owed first.

#### Scenario: Child with money left
- **WHEN** a parent removes a child whose wallet is not empty
- **THEN** the app states the amount owed and asks before removing

#### Scenario: Last parent
- **WHEN** a parent tries to remove themselves
- **THEN** it is refused

### Requirement: Family name
Members SHALL see the family's name, and a parent SHALL be able to change it.

#### Scenario: Child renames
- **WHEN** a child tries to rename the family
- **THEN** it is refused
