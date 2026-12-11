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
