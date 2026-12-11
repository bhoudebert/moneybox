use axum::Json;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};

/// A business error: the status and a stable code the app translates.
#[derive(Debug)]
pub struct Error(pub StatusCode, pub &'static str);

pub const UNAUTHORIZED: Error = Error(StatusCode::UNAUTHORIZED, "unauthorized");
pub const FORBIDDEN: Error = Error(StatusCode::FORBIDDEN, "forbidden");
pub const NOT_FOUND: Error = Error(StatusCode::NOT_FOUND, "not_found");

pub const TOO_MANY: Error = Error(StatusCode::TOO_MANY_REQUESTS, "too_many_requests");

pub fn invalid(code: &'static str) -> Error {
    Error(StatusCode::BAD_REQUEST, code)
}

pub fn conflict(code: &'static str) -> Error {
    Error(StatusCode::CONFLICT, code)
}

impl From<sqlx::Error> for Error {
    fn from(error: sqlx::Error) -> Self {
        tracing::error!(%error, "database error");
        Error(StatusCode::INTERNAL_SERVER_ERROR, "internal")
    }
}

impl IntoResponse for Error {
    fn into_response(self) -> Response {
        (self.0, Json(serde_json::json!({ "error": self.1 }))).into_response()
    }
}

pub type Result<T> = std::result::Result<T, Error>;
