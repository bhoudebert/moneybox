#!/bin/sh
# First start only: the runtime role. The migrations grant it what it needs.
psql -v ON_ERROR_STOP=1 -v password="$APP_DB_PASSWORD" -U "$POSTGRES_USER" -d "$POSTGRES_DB" <<'SQL'
CREATE ROLE moneybox_app LOGIN PASSWORD :'password';
SQL
