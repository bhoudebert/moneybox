CREATE TABLE families (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE members (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    family_id uuid NOT NULL REFERENCES families,
    name text NOT NULL,
    role text NOT NULL CHECK (role IN ('parent', 'child')),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE invitations (
    code_hash bytea PRIMARY KEY,
    member_id uuid NOT NULL REFERENCES members,
    expires_at timestamptz NOT NULL
);

CREATE TABLE devices (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    member_id uuid NOT NULL REFERENCES members,
    name text NOT NULL,
    token_hash bytea NOT NULL UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now(),
    revoked_at timestamptz
);

-- balance and reserved are projections of the ledger, updated in the same transaction as the entries.
CREATE TABLE wallets (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    family_id uuid NOT NULL REFERENCES families,
    member_id uuid NOT NULL UNIQUE REFERENCES members,
    balance bigint NOT NULL DEFAULT 0,
    reserved bigint NOT NULL DEFAULT 0,
    CHECK (reserved >= 0 AND reserved <= balance)
);

CREATE TABLE ledger_accounts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    family_id uuid NOT NULL REFERENCES families,
    kind text NOT NULL CHECK (kind IN ('allowance', 'settlement', 'wallet')),
    wallet_id uuid UNIQUE REFERENCES wallets,
    CHECK ((kind = 'wallet') = (wallet_id IS NOT NULL))
);
CREATE UNIQUE INDEX one_family_account ON ledger_accounts (family_id, kind) WHERE wallet_id IS NULL;

CREATE TABLE withdrawals (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    family_id uuid NOT NULL REFERENCES families,
    wallet_id uuid NOT NULL REFERENCES wallets,
    amount bigint NOT NULL CHECK (amount > 0),
    note text NOT NULL DEFAULT '',
    status text NOT NULL DEFAULT 'requested'
        CHECK (status IN ('requested', 'approved', 'settled', 'rejected', 'cancelled')),
    idempotency_key text NOT NULL,
    created_by uuid NOT NULL REFERENCES members,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (family_id, idempotency_key)
);

CREATE TABLE ledger_transactions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    seq bigint GENERATED ALWAYS AS IDENTITY,
    family_id uuid NOT NULL REFERENCES families,
    kind text NOT NULL CHECK (kind IN ('credit', 'withdrawal')),
    note text NOT NULL DEFAULT '',
    idempotency_key text,
    withdrawal_id uuid UNIQUE REFERENCES withdrawals,
    created_by uuid NOT NULL REFERENCES members,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (family_id, idempotency_key)
);

CREATE TABLE ledger_entries (
    transaction_id uuid NOT NULL REFERENCES ledger_transactions,
    account_id uuid NOT NULL REFERENCES ledger_accounts,
    amount bigint NOT NULL CHECK (amount <> 0),
    PRIMARY KEY (transaction_id, account_id)
);
CREATE INDEX ledger_entries_account ON ledger_entries (account_id);

CREATE FUNCTION ledger_is_balanced() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF (SELECT sum(amount) FROM ledger_entries WHERE transaction_id = NEW.transaction_id) <> 0 THEN
        RAISE EXCEPTION 'unbalanced ledger transaction %', NEW.transaction_id;
    END IF;
    RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER balanced AFTER INSERT ON ledger_entries
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION ledger_is_balanced();

CREATE FUNCTION ledger_is_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'the ledger is immutable: correct with a reversing transaction';
END $$;
CREATE TRIGGER immutable BEFORE UPDATE OR DELETE ON ledger_transactions
    FOR EACH ROW EXECUTE FUNCTION ledger_is_immutable();
CREATE TRIGGER immutable BEFORE UPDATE OR DELETE ON ledger_entries
    FOR EACH ROW EXECUTE FUNCTION ledger_is_immutable();

-- The runtime role (infra/initdb) is neither superuser nor owner. Absent in tests.
DO $$
BEGIN
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'moneybox_app') THEN
        GRANT USAGE ON SCHEMA public TO moneybox_app;
        GRANT SELECT, INSERT ON ALL TABLES IN SCHEMA public TO moneybox_app;
        GRANT UPDATE ON wallets, withdrawals, devices TO moneybox_app;
        GRANT DELETE ON invitations TO moneybox_app;
    END IF;
END $$;
