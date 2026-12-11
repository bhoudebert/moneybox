use axum::extract::FromRequestParts;
use axum::http::header::AUTHORIZATION;
use axum::http::request::Parts;
use sha2::{Digest, Sha256};
use uuid::Uuid;

use crate::App;
use crate::error::{Error, FORBIDDEN, Result, UNAUTHORIZED};

/// Crockford base32: no I, L, O or U to mistype.
const ALPHABET: &[u8; 32] = b"0123456789ABCDEFGHJKMNPQRSTVWXYZ";

pub fn hash(secret: &str) -> Vec<u8> {
    Sha256::digest(secret.as_bytes()).to_vec()
}

/// A 256-bit bearer token, in hexadecimal.
pub fn new_token() -> String {
    rand::random::<[u8; 32]>()
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}

/// A 50-bit single-use enrolment code, short enough to type.
pub fn new_code() -> String {
    rand::random::<[u8; 10]>()
        .iter()
        .map(|b| ALPHABET[usize::from(b % 32)] as char)
        .collect()
}

/// What a person types: any case, with or without separators.
pub fn normalize_code(code: &str) -> String {
    code.chars()
        .filter(char::is_ascii_alphanumeric)
        .map(|c| match c.to_ascii_uppercase() {
            'O' => '0',
            'I' | 'L' => '1',
            c => c,
        })
        .collect()
}

/// The caller, read from the database on every request so that revocation is immediate.
pub struct Caller {
    pub member_id: Uuid,
    pub family_id: Uuid,
    pub device_id: Uuid,
    pub parent: bool,
}

impl Caller {
    pub fn require_parent(&self) -> Result<()> {
        if self.parent { Ok(()) } else { Err(FORBIDDEN) }
    }
}

impl FromRequestParts<App> for Caller {
    type Rejection = Error;

    async fn from_request_parts(parts: &mut Parts, app: &App) -> Result<Self> {
        let token = parts
            .headers
            .get(AUTHORIZATION)
            .and_then(|value| value.to_str().ok())
            .and_then(|value| value.strip_prefix("Bearer "))
            .ok_or(UNAUTHORIZED)?;
        let row: Option<(Uuid, Uuid, Uuid, bool)> = sqlx::query_as(
            "SELECT m.id, m.family_id, d.id, m.role = 'parent'
             FROM devices d JOIN members m ON m.id = d.member_id
             WHERE d.token_hash = $1 AND d.revoked_at IS NULL AND m.removed_at IS NULL",
        )
        .bind(hash(token))
        .fetch_optional(&app.db)
        .await?;
        let (member_id, family_id, device_id, parent) = row.ok_or(UNAUTHORIZED)?;
        Ok(Caller {
            member_id,
            family_id,
            device_id,
            parent,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_typed_code_matches_the_issued_one() {
        assert_eq!(normalize_code(" ab1o0-il "), "AB10011");
        let code = new_code();
        assert_eq!(code.len(), 10);
        assert_eq!(normalize_code(&code), code);
    }
}
