//! Families, members, enrolment and devices.

use axum::Json;
use axum::extract::{Path, State};
use axum::http::{HeaderMap, StatusCode};
use serde::{Deserialize, Serialize};
use sqlx::PgConnection;
use uuid::Uuid;

use crate::auth::{Caller, hash, new_code, new_token, normalize_code};
use crate::error::{Error, FORBIDDEN, NOT_FOUND, Result, UNAUTHORIZED, conflict, invalid};
use crate::{App, text};

#[derive(Serialize)]
pub struct Member {
    id: Uuid,
    name: String,
    role: &'static str,
}

fn role_name(parent: bool) -> &'static str {
    if parent { "parent" } else { "child" }
}

#[derive(Serialize)]
pub struct Session {
    token: String,
    member: Member,
}

#[derive(Serialize)]
pub struct Invitation {
    code: String,
    member: Member,
}

async fn enrol(db: &mut PgConnection, member_id: Uuid, device: &str) -> Result<String> {
    let token = new_token();
    sqlx::query("INSERT INTO devices (member_id, name, token_hash) VALUES ($1, $2, $3)")
        .bind(member_id)
        .bind(device)
        .bind(hash(&token))
        .execute(db)
        .await?;
    Ok(token)
}

/// A new code replaces the member's pending one. Valid 30 minutes, usable once.
pub async fn issue_code(db: &mut PgConnection, member_id: Uuid) -> sqlx::Result<String> {
    let code = new_code();
    sqlx::query("DELETE FROM invitations WHERE member_id = $1 OR expires_at < now()")
        .bind(member_id)
        .execute(&mut *db)
        .await?;
    sqlx::query(
        "INSERT INTO invitations (code_hash, member_id, expires_at)
         VALUES ($1, $2, now() + interval '30 minutes')",
    )
    .bind(hash(&code))
    .bind(member_id)
    .execute(db)
    .await?;
    Ok(code)
}

#[derive(Deserialize)]
pub struct NewFamily {
    family_name: String,
    parent_name: String,
    device_name: String,
}

pub async fn create_family(
    State(app): State<App>,
    headers: HeaderMap,
    Json(body): Json<NewFamily>,
) -> Result<(StatusCode, Json<Session>)> {
    let given = headers.get("x-setup-token").and_then(|v| v.to_str().ok());
    // Comparing digests leaks nothing useful through timing.
    if app.setup_token.is_none() || given.map(hash) != app.setup_token.as_deref().map(hash) {
        return Err(FORBIDDEN);
    }
    let family_name = text(&body.family_name, 50)?;
    let parent_name = text(&body.parent_name, 50)?;
    let device_name = text(&body.device_name, 50)?;

    let mut tx = app.db.begin().await?;
    let family_id: Uuid =
        sqlx::query_scalar("INSERT INTO families (name) VALUES ($1) RETURNING id")
            .bind(&family_name)
            .fetch_one(&mut *tx)
            .await?;
    sqlx::query(
        "INSERT INTO ledger_accounts (family_id, kind) VALUES ($1, 'allowance'), ($1, 'settlement')",
    )
    .bind(family_id)
    .execute(&mut *tx)
    .await?;
    let id: Uuid = sqlx::query_scalar(
        "INSERT INTO members (family_id, name, role) VALUES ($1, $2, 'parent') RETURNING id",
    )
    .bind(family_id)
    .bind(&parent_name)
    .fetch_one(&mut *tx)
    .await?;
    let token = enrol(&mut tx, id, &device_name).await?;
    tx.commit().await?;

    let member = Member {
        id,
        name: parent_name,
        role: "parent",
    };
    Ok((StatusCode::CREATED, Json(Session { token, member })))
}

#[derive(Deserialize)]
pub struct Redeem {
    code: String,
    device_name: String,
}

pub async fn redeem(
    State(app): State<App>,
    Json(body): Json<Redeem>,
) -> Result<(StatusCode, Json<Session>)> {
    let device_name = text(&body.device_name, 50)?;
    let mut tx = app.db.begin().await?;
    // Deleting is what makes the code single-use, even for two simultaneous attempts.
    let member_id: Uuid = sqlx::query_scalar(
        "DELETE FROM invitations WHERE code_hash = $1 AND expires_at > now() RETURNING member_id",
    )
    .bind(hash(&normalize_code(&body.code)))
    .fetch_optional(&mut *tx)
    .await?
    .ok_or(UNAUTHORIZED)?;
    let (name, parent): (String, bool) =
        sqlx::query_as("SELECT name, role = 'parent' FROM members WHERE id = $1")
            .bind(member_id)
            .fetch_one(&mut *tx)
            .await?;
    let token = enrol(&mut tx, member_id, &device_name).await?;
    tx.commit().await?;

    let member = Member {
        id: member_id,
        name,
        role: role_name(parent),
    };
    Ok((StatusCode::CREATED, Json(Session { token, member })))
}

pub async fn me(State(app): State<App>, caller: Caller) -> Result<Json<Member>> {
    let name = sqlx::query_scalar("SELECT name FROM members WHERE id = $1")
        .bind(caller.member_id)
        .fetch_one(&app.db)
        .await?;
    Ok(Json(Member {
        id: caller.member_id,
        name,
        role: role_name(caller.parent),
    }))
}

pub async fn members(State(app): State<App>, caller: Caller) -> Result<Json<Vec<Member>>> {
    let rows: Vec<(Uuid, String, bool)> = sqlx::query_as(
        "SELECT id, name, role = 'parent' FROM members
         WHERE family_id = $1 AND ($2 OR id = $3) ORDER BY created_at",
    )
    .bind(caller.family_id)
    .bind(caller.parent)
    .bind(caller.member_id)
    .fetch_all(&app.db)
    .await?;
    Ok(Json(
        rows.into_iter()
            .map(|(id, name, parent)| Member {
                id,
                name,
                role: role_name(parent),
            })
            .collect(),
    ))
}

#[derive(Deserialize)]
pub struct NewMember {
    name: String,
    role: String,
}

pub async fn add_member(
    State(app): State<App>,
    caller: Caller,
    Json(body): Json<NewMember>,
) -> Result<(StatusCode, Json<Invitation>)> {
    caller.require_parent()?;
    let name = text(&body.name, 50)?;
    let parent = match body.role.as_str() {
        "parent" => true,
        "child" => false,
        _ => return Err(invalid("invalid_role")),
    };

    let mut tx = app.db.begin().await?;
    let id: Uuid = sqlx::query_scalar(
        "INSERT INTO members (family_id, name, role) VALUES ($1, $2, $3) RETURNING id",
    )
    .bind(caller.family_id)
    .bind(&name)
    .bind(role_name(parent))
    .fetch_one(&mut *tx)
    .await?;
    if !parent {
        let wallet_id: Uuid = sqlx::query_scalar(
            "INSERT INTO wallets (family_id, member_id) VALUES ($1, $2) RETURNING id",
        )
        .bind(caller.family_id)
        .bind(id)
        .fetch_one(&mut *tx)
        .await?;
        sqlx::query(
            "INSERT INTO ledger_accounts (family_id, kind, wallet_id) VALUES ($1, 'wallet', $2)",
        )
        .bind(caller.family_id)
        .bind(wallet_id)
        .execute(&mut *tx)
        .await?;
    }
    let code = issue_code(&mut tx, id).await?;
    tx.commit().await?;

    let member = Member {
        id,
        name,
        role: role_name(parent),
    };
    Ok((StatusCode::CREATED, Json(Invitation { code, member })))
}

/// A new code for an existing member: another phone, or a replaced one.
pub async fn invite(
    State(app): State<App>,
    caller: Caller,
    Path(member_id): Path<Uuid>,
) -> Result<(StatusCode, Json<Invitation>)> {
    caller.require_parent()?;
    let mut tx = app.db.begin().await?;
    let (name, parent): (String, bool) = sqlx::query_as(
        "SELECT name, role = 'parent' FROM members WHERE id = $1 AND family_id = $2",
    )
    .bind(member_id)
    .bind(caller.family_id)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or(NOT_FOUND)?;
    let code = issue_code(&mut tx, member_id).await?;
    tx.commit().await?;

    let member = Member {
        id: member_id,
        name,
        role: role_name(parent),
    };
    Ok((StatusCode::CREATED, Json(Invitation { code, member })))
}

#[derive(Serialize)]
pub struct Device {
    id: Uuid,
    name: String,
    member_name: String,
    current: bool,
}

pub async fn devices(State(app): State<App>, caller: Caller) -> Result<Json<Vec<Device>>> {
    caller.require_parent()?;
    let rows: Vec<(Uuid, String, String)> = sqlx::query_as(
        "SELECT d.id, d.name, m.name FROM devices d JOIN members m ON m.id = d.member_id
         WHERE m.family_id = $1 AND d.revoked_at IS NULL ORDER BY d.created_at",
    )
    .bind(caller.family_id)
    .fetch_all(&app.db)
    .await?;
    Ok(Json(
        rows.into_iter()
            .map(|(id, name, member_name)| Device {
                id,
                name,
                member_name,
                current: id == caller.device_id,
            })
            .collect(),
    ))
}

pub async fn revoke(
    State(app): State<App>,
    caller: Caller,
    Path(device_id): Path<Uuid>,
) -> Result<StatusCode> {
    caller.require_parent()?;
    if device_id == caller.device_id {
        // Revoking the phone in hand is how a family locks itself out.
        return Err::<_, Error>(conflict("current_device"));
    }
    let done = sqlx::query(
        "UPDATE devices SET revoked_at = now()
         WHERE id = $1 AND member_id IN (SELECT id FROM members WHERE family_id = $2)",
    )
    .bind(device_id)
    .bind(caller.family_id)
    .execute(&app.db)
    .await?;
    if done.rows_affected() == 0 {
        return Err(NOT_FOUND);
    }
    Ok(StatusCode::NO_CONTENT)
}
