-- Removing a person hides them and cuts their access; the ledger keeps their history.
ALTER TABLE members ADD COLUMN removed_at timestamptz;
ALTER TABLE wallets ADD COLUMN closed_at timestamptz;
