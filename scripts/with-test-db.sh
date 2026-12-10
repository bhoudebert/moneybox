#!/bin/sh
# Runs a command with DATABASE_URL set. Uses yours if set, otherwise a throwaway PostgreSQL (nix develop has it).
[ -n "$DATABASE_URL" ] && exec "$@"
dir=$(mktemp -d) || exit 1
trap 'pg_ctl -D "$dir/data" -m immediate stop >/dev/null 2>&1; rm -rf "$dir"' EXIT INT TERM
initdb -D "$dir/data" -U postgres --auth=trust >/dev/null || exit 1
# Unix socket only: no port to collide with, nothing exposed.
pg_ctl -D "$dir/data" -l "$dir/log" -o "-k $dir -c listen_addresses=''" -w start >/dev/null || { cat "$dir/log"; exit 1; }
DATABASE_URL="postgresql://postgres@localhost/postgres?host=$dir" "$@"
