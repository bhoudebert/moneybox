//! Wallets, credits and withdrawals. Every change of a balance happens here, in one SQL transaction.

use axum::Json;
use axum::extract::{Path, State};
use axum::http::{HeaderMap, StatusCode};
use moneybox_ledger::{Account, Action, Amount, Postings, Status, Step, credit, settlement, step};
use serde::{Deserialize, Serialize};
use sqlx::{PgConnection, PgPool};
use uuid::Uuid;

use crate::auth::Caller;
use crate::error::{FORBIDDEN, NOT_FOUND, Result, conflict, invalid};
use crate::{App, note};

#[derive(Serialize)]
pub struct Wallet {
    id: Uuid,
    member_id: Uuid,
    name: String,
    balance: i64,
    reserved: i64,
    available: i64,
}

#[derive(Serialize)]
pub struct Entry {
    id: Uuid,
    kind: String,
    /// Signed from the child's point of view.
    amount: i64,
    note: String,
    created_at: String,
}

#[derive(Serialize)]
pub struct Withdrawal {
    id: Uuid,
    wallet_id: Uuid,
    name: String,
    amount: i64,
    note: String,
    status: String,
    created_at: String,
}

#[derive(Deserialize)]
pub struct Money {
    amount: i64,
    #[serde(default)]
    note: String,
}

#[derive(Deserialize)]
pub struct NewWithdrawal {
    wallet_id: Uuid,
    amount: i64,
    #[serde(default)]
    note: String,
}

fn amount(cents: i64) -> Result<Amount> {
    Amount::new(cents).ok_or(invalid("invalid_amount"))
}

fn idempotency_key(headers: &HeaderMap) -> Result<&str> {
    headers
        .get("idempotency-key")
        .and_then(|v| v.to_str().ok())
        .filter(|key| (8..=100).contains(&key.len()))
        .ok_or(invalid("missing_idempotency_key"))
}

/// 404 both for an unknown wallet and for one the caller may not see.
async fn check_wallet(db: &PgPool, caller: &Caller, wallet_id: Uuid) -> Result<()> {
    sqlx::query_scalar::<_, Uuid>(
        "SELECT id FROM wallets
         WHERE id = $1 AND family_id = $2 AND closed_at IS NULL AND ($3 OR member_id = $4)",
    )
    .bind(wallet_id)
    .bind(caller.family_id)
    .bind(caller.parent)
    .bind(caller.member_id)
    .fetch_optional(db)
    .await?
    .map(|_| ())
    .ok_or(NOT_FOUND)
}

pub async fn wallets(State(app): State<App>, caller: Caller) -> Result<Json<Vec<Wallet>>> {
    let rows: Vec<(Uuid, Uuid, String, i64, i64)> = sqlx::query_as(
        "SELECT w.id, m.id, m.name, w.balance, w.reserved
         FROM wallets w JOIN members m ON m.id = w.member_id
         WHERE w.family_id = $1 AND w.closed_at IS NULL AND ($2 OR m.id = $3) ORDER BY m.created_at",
    )
    .bind(caller.family_id)
    .bind(caller.parent)
    .bind(caller.member_id)
    .fetch_all(&app.db)
    .await?;
    Ok(Json(
        rows.into_iter()
            .map(|(id, member_id, name, balance, reserved)| Wallet {
                id,
                member_id,
                name,
                balance,
                reserved,
                available: balance - reserved,
            })
            .collect(),
    ))
}

// shortcut: the last 200 entries only, add cursor pagination when a history outgrows it.
pub async fn history(
    State(app): State<App>,
    caller: Caller,
    Path(wallet_id): Path<Uuid>,
) -> Result<Json<Vec<Entry>>> {
    check_wallet(&app.db, &caller, wallet_id).await?;
    let rows: Vec<(Uuid, String, i64, String, String)> = sqlx::query_as(
        r#"SELECT t.id, t.kind, -e.amount, t.note,
                  to_char(t.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
           FROM ledger_entries e
           JOIN ledger_accounts a ON a.id = e.account_id
           JOIN ledger_transactions t ON t.id = e.transaction_id
           WHERE a.wallet_id = $1 ORDER BY t.seq DESC LIMIT 200"#,
    )
    .bind(wallet_id)
    .fetch_all(&app.db)
    .await?;
    Ok(Json(
        rows.into_iter()
            .map(|(id, kind, amount, note, created_at)| Entry {
                id,
                kind,
                amount,
                note,
                created_at,
            })
            .collect(),
    ))
}

async fn post(
    db: &mut PgConnection,
    transaction_id: Uuid,
    family_id: Uuid,
    wallet_id: Uuid,
    postings: Postings,
) -> Result<()> {
    for (account, amount) in postings {
        let (kind, wallet) = match account {
            Account::Allowance => ("allowance", None),
            Account::Settlement => ("settlement", None),
            Account::Wallet => ("wallet", Some(wallet_id)),
        };
        sqlx::query(
            "INSERT INTO ledger_entries (transaction_id, account_id, amount)
             SELECT $1, id, $2 FROM ledger_accounts
             WHERE family_id = $3 AND kind = $4 AND wallet_id IS NOT DISTINCT FROM $5",
        )
        .bind(transaction_id)
        .bind(amount)
        .bind(family_id)
        .bind(kind)
        .bind(wallet)
        .execute(&mut *db)
        .await?;
        // The wallet is a debt: a credit of the account (negative) raises the child's balance.
        if account == Account::Wallet {
            // The predicate is re-checked after waiting on the row: nothing lands in a wallet just closed.
            let updated = sqlx::query(
                "UPDATE wallets SET balance = balance - $1 WHERE id = $2 AND closed_at IS NULL",
            )
            .bind(amount)
            .bind(wallet_id)
            .execute(&mut *db)
            .await?;
            if updated.rows_affected() == 0 {
                return Err(NOT_FOUND);
            }
        }
    }
    Ok(())
}

pub async fn add_credit(
    State(app): State<App>,
    caller: Caller,
    Path(wallet_id): Path<Uuid>,
    headers: HeaderMap,
    Json(body): Json<Money>,
) -> Result<StatusCode> {
    caller.require_parent()?;
    let key = idempotency_key(&headers)?;
    let amount = amount(body.amount)?;
    let note = note(&body.note)?;
    check_wallet(&app.db, &caller, wallet_id).await?;

    let mut tx = app.db.begin().await?;
    let inserted: Option<Uuid> = sqlx::query_scalar(
        "INSERT INTO ledger_transactions (family_id, kind, note, idempotency_key, created_by)
         VALUES ($1, 'credit', $2, $3, $4)
         ON CONFLICT (family_id, idempotency_key) DO NOTHING RETURNING id",
    )
    .bind(caller.family_id)
    .bind(&note)
    .bind(key)
    .bind(caller.member_id)
    .fetch_optional(&mut *tx)
    .await?;
    let Some(transaction_id) = inserted else {
        let same: bool = sqlx::query_scalar(
            "SELECT EXISTS (
                 SELECT 1 FROM ledger_transactions t
                 JOIN ledger_entries e ON e.transaction_id = t.id
                 JOIN ledger_accounts a ON a.id = e.account_id
                 WHERE t.family_id = $1 AND t.idempotency_key = $2 AND t.note = $3
                   AND a.wallet_id = $4 AND e.amount = $5)",
        )
        .bind(caller.family_id)
        .bind(key)
        .bind(&note)
        .bind(wallet_id)
        .bind(-amount.cents())
        .fetch_one(&mut *tx)
        .await?;
        return if same {
            Ok(StatusCode::OK)
        } else {
            Err(conflict("idempotency_key_reused"))
        };
    };
    post(
        &mut tx,
        transaction_id,
        caller.family_id,
        wallet_id,
        credit(amount),
    )
    .await?;
    tx.commit().await?;
    Ok(StatusCode::CREATED)
}

pub async fn withdrawals(State(app): State<App>, caller: Caller) -> Result<Json<Vec<Withdrawal>>> {
    // Open requests first, so the limit never hides one a parent has to act on.
    let rows: Vec<(Uuid, Uuid, String, i64, String, String, String)> = sqlx::query_as(
        r#"SELECT r.id, r.wallet_id, m.name, r.amount, r.note, r.status,
                  to_char(r.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
           FROM withdrawals r
           JOIN wallets w ON w.id = r.wallet_id
           JOIN members m ON m.id = w.member_id
           WHERE r.family_id = $1 AND w.closed_at IS NULL AND ($2 OR m.id = $3)
           ORDER BY r.status IN ('requested', 'approved') DESC, r.created_at DESC LIMIT 100"#,
    )
    .bind(caller.family_id)
    .bind(caller.parent)
    .bind(caller.member_id)
    .fetch_all(&app.db)
    .await?;
    Ok(Json(
        rows.into_iter()
            .map(
                |(id, wallet_id, name, amount, note, status, created_at)| Withdrawal {
                    id,
                    wallet_id,
                    name,
                    amount,
                    note,
                    status,
                    created_at,
                },
            )
            .collect(),
    ))
}

pub async fn request_withdrawal(
    State(app): State<App>,
    caller: Caller,
    headers: HeaderMap,
    Json(body): Json<NewWithdrawal>,
) -> Result<StatusCode> {
    let key = idempotency_key(&headers)?;
    let amount = amount(body.amount)?;
    let note = note(&body.note)?;
    check_wallet(&app.db, &caller, body.wallet_id).await?;

    let inserted = sqlx::query(
        "INSERT INTO withdrawals (family_id, wallet_id, amount, note, idempotency_key, created_by)
         SELECT $1, id, $3, $4, $5, $6 FROM wallets WHERE id = $2 AND balance - reserved >= $3
         ON CONFLICT (family_id, idempotency_key) DO NOTHING",
    )
    .bind(caller.family_id)
    .bind(body.wallet_id)
    .bind(amount.cents())
    .bind(&note)
    .bind(key)
    .bind(caller.member_id)
    .execute(&app.db)
    .await?;
    if inserted.rows_affected() == 1 {
        return Ok(StatusCode::CREATED);
    }
    let existing: Option<(Uuid, i64, String)> = sqlx::query_as(
        "SELECT wallet_id, amount, note FROM withdrawals
         WHERE family_id = $1 AND idempotency_key = $2",
    )
    .bind(caller.family_id)
    .bind(key)
    .fetch_optional(&app.db)
    .await?;
    match existing {
        None => Err(conflict("insufficient_funds")),
        Some(found) if found == (body.wallet_id, amount.cents(), note) => Ok(StatusCode::OK),
        Some(_) => Err(conflict("idempotency_key_reused")),
    }
}

pub async fn act(
    State(app): State<App>,
    caller: Caller,
    Path((id, action)): Path<(Uuid, String)>,
) -> Result<StatusCode> {
    let action = match action.as_str() {
        "approve" => Action::Approve,
        "reject" => Action::Reject,
        "settle" => Action::Settle,
        "cancel" => Action::Cancel,
        _ => return Err(NOT_FOUND),
    };

    let mut tx = app.db.begin().await?;
    // The row lock serialises two actions on one request.
    let (wallet_id, cents, note, status, owner): (Uuid, i64, String, String, Uuid) =
        sqlx::query_as(
            "SELECT r.wallet_id, r.amount, r.note, r.status, w.member_id
             FROM withdrawals r JOIN wallets w ON w.id = r.wallet_id
             WHERE r.id = $1 AND r.family_id = $2 AND w.closed_at IS NULL FOR UPDATE OF r",
        )
        .bind(id)
        .bind(caller.family_id)
        .fetch_optional(&mut *tx)
        .await?
        .ok_or(NOT_FOUND)?;
    if !caller.parent {
        if owner != caller.member_id {
            return Err(NOT_FOUND);
        }
        if action != Action::Cancel {
            return Err(FORBIDDEN);
        }
    }
    let status = Status::parse(&status).ok_or(conflict("invalid_state"))?;
    let (to, reserve, pay) = match step(status, action).ok_or(conflict("invalid_state"))? {
        Step::Done => return Ok(StatusCode::OK),
        Step::Move { to, reserve, pay } => (to, reserve, pay),
    };

    // The availability test is in the UPDATE itself: concurrent approvals queue on the wallet row.
    if reserve != 0 {
        let updated = sqlx::query(
            "UPDATE wallets SET reserved = reserved + $1
             WHERE id = $2 AND balance - reserved >= $1",
        )
        .bind(reserve * cents)
        .bind(wallet_id)
        .execute(&mut *tx)
        .await?;
        if updated.rows_affected() == 0 {
            return Err(conflict("insufficient_funds"));
        }
    }
    if pay {
        let transaction_id: Uuid = sqlx::query_scalar(
            "INSERT INTO ledger_transactions (family_id, kind, note, withdrawal_id, created_by)
             VALUES ($1, 'withdrawal', $2, $3, $4) RETURNING id",
        )
        .bind(caller.family_id)
        .bind(&note)
        .bind(id)
        .bind(caller.member_id)
        .fetch_one(&mut *tx)
        .await?;
        post(
            &mut tx,
            transaction_id,
            caller.family_id,
            wallet_id,
            settlement(amount(cents)?),
        )
        .await?;
    }
    sqlx::query("UPDATE withdrawals SET status = $1 WHERE id = $2")
        .bind(to.as_str())
        .bind(id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(StatusCode::OK)
}
