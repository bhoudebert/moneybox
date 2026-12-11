pub mod auth;
mod error;
pub mod family;
mod limit;
mod money;

use std::time::Duration;

use axum::Router;
use axum::extract::{Request, State};
use axum::http::StatusCode;
use axum::middleware::{self, Next};
use axum::response::Response;
use axum::routing::{get, post};
use sqlx::PgPool;

use crate::error::{Result, invalid};
use crate::limit::Limit;

pub static MIGRATOR: sqlx::migrate::Migrator = sqlx::migrate!();

#[derive(Clone)]
pub struct App {
    pub db: PgPool,
    families: Limit,
    redeems: Limit,
}

impl App {
    pub fn new(db: PgPool) -> Self {
        Self {
            db,
            families: Limit::new(30, Duration::from_secs(3600)),
            redeems: Limit::new(30, Duration::from_secs(60)),
        }
    }
}

/// A required, trimmed, single-line label.
fn text(value: &str, max: usize) -> Result<String> {
    let value = value.trim();
    if value.is_empty() || value.chars().count() > max || value.chars().any(char::is_control) {
        return Err(invalid("invalid_text"));
    }
    Ok(value.to_owned())
}

/// An optional label.
fn note(value: &str) -> Result<String> {
    if value.trim().is_empty() {
        Ok(String::new())
    } else {
        text(value, 200)
    }
}

async fn health(State(app): State<App>) -> StatusCode {
    match sqlx::query("SELECT 1").execute(&app.db).await {
        Ok(_) => StatusCode::OK,
        Err(_) => StatusCode::SERVICE_UNAVAILABLE,
    }
}

/// Method, path and status only: headers and bodies carry secrets.
async fn log(request: Request, next: Next) -> Response {
    let method = request.method().clone();
    let path = request.uri().path().to_owned();
    let response = next.run(request).await;
    if path != "/healthz" {
        tracing::info!(%method, path, status = response.status().as_u16(), "request");
    }
    response
}

pub fn router(app: App) -> Router {
    Router::new()
        .route("/healthz", get(health))
        .route("/v1/families", post(family::create_family))
        .route("/v1/invitations/redeem", post(family::redeem))
        .route("/v1/me", get(family::me))
        .route("/v1/members", get(family::members).post(family::add_member))
        .route("/v1/members/{id}/invitations", post(family::invite))
        .route("/v1/members/{id}/remove", post(family::remove))
        .route("/v1/family", get(family::show).post(family::rename))
        .route("/v1/devices", get(family::devices))
        .route("/v1/devices/{id}/revoke", post(family::revoke))
        .route("/v1/wallets", get(money::wallets))
        .route("/v1/wallets/{id}/transactions", get(money::history))
        .route("/v1/wallets/{id}/credits", post(money::add_credit))
        .route(
            "/v1/withdrawals",
            get(money::withdrawals).post(money::request_withdrawal),
        )
        .route("/v1/withdrawals/{id}/{action}", post(money::act))
        .layer(middleware::from_fn(log))
        .with_state(app)
}
