use std::io::{Read, Write};
use std::net::TcpStream;
use std::time::Duration;

use moneybox_server::{App, MIGRATOR, family, router};
use sqlx::PgPool;
use tokio::signal::unix::{SignalKind, signal};

const USAGE: &str = "usage: moneybox-server [serve | members | invite <member-id> | healthcheck]";

type Failure = Box<dyn std::error::Error>;

fn env(name: &str) -> Result<String, Failure> {
    std::env::var(name).map_err(|_| format!("{name} is not set").into())
}

fn port() -> String {
    std::env::var("PORT").unwrap_or_else(|_| "8080".into())
}

#[tokio::main]
async fn main() -> Result<(), Failure> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let args: Vec<&str> = args.iter().map(String::as_str).collect();
    if args == ["healthcheck"] {
        return healthcheck();
    }
    tracing_subscriber::fmt()
        .with_ansi(false)
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "info,sqlx=warn".into()),
        )
        .init();
    let db = PgPool::connect(&env("DATABASE_URL")?).await?;

    match args[..] {
        [] | ["serve"] => serve(db).await?,
        // Recovery when a parent has lost every phone: shell access to the server is the proof.
        ["members"] => {
            let rows: Vec<(String, String, String, String)> = sqlx::query_as(
                "SELECT m.id::text, f.name, m.name, m.role FROM members m
                 JOIN families f ON f.id = m.family_id ORDER BY f.name, m.created_at",
            )
            .fetch_all(&db)
            .await?;
            for (id, family, name, role) in rows {
                println!("{id}  {family}  {name}  {role}");
            }
        }
        ["invite", member_id] => {
            let mut tx = db.begin().await?;
            let id: String = sqlx::query_scalar("SELECT id::text FROM members WHERE id::text = $1")
                .bind(member_id)
                .fetch_optional(&mut *tx)
                .await?
                .ok_or("no such member")?;
            let code = family::issue_code(&mut tx, id.parse()?).await?;
            tx.commit().await?;
            println!("{code}");
        }
        _ => return Err(USAGE.into()),
    }
    Ok(())
}

async fn serve(db: PgPool) -> Result<(), Failure> {
    // The schema follows the binary: pending migrations are applied before listening.
    MIGRATOR.run(&db).await?;
    let setup_token = std::env::var("SETUP_TOKEN").ok().filter(|t| !t.is_empty());
    if setup_token.as_ref().is_some_and(|t| t.len() < 16) {
        return Err("SETUP_TOKEN must be at least 16 characters".into());
    }
    let listener = tokio::net::TcpListener::bind(format!("0.0.0.0:{}", port())).await?;
    tracing::info!(address = %listener.local_addr()?, "listening");
    let mut terminate = signal(SignalKind::terminate())?;
    axum::serve(listener, router(App { db, setup_token }))
        .with_graceful_shutdown(async move {
            tokio::select! {
                _ = terminate.recv() => {}
                _ = tokio::signal::ctrl_c() => {}
            }
        })
        .await?;
    Ok(())
}

/// For the container healthcheck: the runtime image has no curl.
fn healthcheck() -> Result<(), Failure> {
    let mut stream = TcpStream::connect(format!("127.0.0.1:{}", port()))?;
    stream.set_read_timeout(Some(Duration::from_secs(3)))?;
    stream.write_all(b"GET /healthz HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n")?;
    let mut response = String::new();
    stream.read_to_string(&mut response)?;
    if response.starts_with("HTTP/1.1 200") {
        Ok(())
    } else {
        Err("unhealthy".into())
    }
}
