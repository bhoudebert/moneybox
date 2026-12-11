use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode};
use http_body_util::BodyExt;
use moneybox_server::{App, router};
use serde_json::{Value, json};
use sqlx::PgPool;
use tower::ServiceExt;

fn app(db: PgPool) -> Router {
    router(App::new(db))
}

async fn send(
    app: &Router,
    method: &str,
    path: &str,
    token: &str,
    key: &str,
    body: Value,
) -> (StatusCode, Value) {
    let mut request = Request::builder()
        .method(method)
        .uri(path)
        .header("content-type", "application/json")
        .header("authorization", format!("Bearer {token}"));
    if !key.is_empty() {
        request = request.header("idempotency-key", key);
    }
    let response = app
        .clone()
        .oneshot(request.body(Body::from(body.to_string())).unwrap())
        .await
        .unwrap();
    let status = response.status();
    let bytes = response.into_body().collect().await.unwrap().to_bytes();
    (
        status,
        serde_json::from_slice(&bytes).unwrap_or(Value::Null),
    )
}

async fn get(app: &Router, path: &str, token: &str) -> Value {
    let (status, body) = send(app, "GET", path, token, "", Value::Null).await;
    assert_eq!(status, StatusCode::OK, "{path}: {body}");
    body
}

async fn post(app: &Router, path: &str, token: &str, key: &str, body: Value) -> StatusCode {
    send(app, "POST", path, token, key, body).await.0
}

fn str_of(value: &Value) -> String {
    value.as_str().unwrap().to_owned()
}

struct Family {
    parent: String,
    child: String,
    wallet: String,
}

/// A parent, and a child enrolled through a code.
async fn family(app: &Router) -> Family {
    let (status, body) = send(
        app,
        "POST",
        "/v1/families",
        "",
        "",
        json!({"family_name": "Home", "parent_name": "Alex", "device_name": "phone"}),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "{body}");
    let parent = str_of(&body["token"]);
    let (status, body) = send(
        app,
        "POST",
        "/v1/members",
        &parent,
        "",
        json!({"name": "Sam", "role": "child"}),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "{body}");
    let code = str_of(&body["code"]);
    let redeem = json!({"code": code.to_lowercase(), "device_name": "tablet"});
    let (status, body) = send(
        app,
        "POST",
        "/v1/invitations/redeem",
        "",
        "",
        redeem.clone(),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "{body}");
    let child = str_of(&body["token"]);
    // The code is single-use.
    assert_eq!(
        post(app, "/v1/invitations/redeem", "", "", redeem).await,
        StatusCode::UNAUTHORIZED
    );
    let wallet = str_of(&get(app, "/v1/wallets", &parent).await[0]["id"]);
    Family {
        parent,
        child,
        wallet,
    }
}

async fn credit(app: &Router, f: &Family, key: &str, amount: i64) -> StatusCode {
    let path = format!("/v1/wallets/{}/credits", f.wallet);
    post(app, &path, &f.parent, key, json!({"amount": amount})).await
}

async fn request(app: &Router, f: &Family, key: &str, amount: i64) -> StatusCode {
    let body = json!({"wallet_id": f.wallet, "amount": amount, "note": "game"});
    post(app, "/v1/withdrawals", &f.child, key, body).await
}

async fn act(app: &Router, token: &str, id: &Value, action: &str) -> StatusCode {
    let path = format!("/v1/withdrawals/{}/{action}", str_of(id));
    post(app, &path, token, "", Value::Null).await
}

async fn balances(app: &Router, f: &Family) -> (i64, i64) {
    let wallet = &get(app, "/v1/wallets", &f.child).await[0];
    (
        wallet["balance"].as_i64().unwrap(),
        wallet["available"].as_i64().unwrap(),
    )
}

#[sqlx::test]
async fn credit_request_approve_settle_once(db: PgPool) {
    let app = app(db.clone());
    let f = family(&app).await;
    assert_eq!(
        credit(&app, &f, "credit-01", 2000).await,
        StatusCode::CREATED
    );
    assert_eq!(credit(&app, &f, "credit-01", 2000).await, StatusCode::OK);
    assert_eq!(
        credit(&app, &f, "credit-01", 9000).await,
        StatusCode::CONFLICT
    );
    assert_eq!(balances(&app, &f).await, (2000, 2000));

    assert_eq!(
        request(&app, &f, "request-01", 1000).await,
        StatusCode::CREATED
    );
    assert_eq!(request(&app, &f, "request-01", 1000).await, StatusCode::OK);
    let id = get(&app, "/v1/withdrawals", &f.parent).await[0]["id"].clone();

    assert_eq!(
        act(&app, &f.parent, &id, "settle").await,
        StatusCode::CONFLICT
    );
    assert_eq!(act(&app, &f.parent, &id, "approve").await, StatusCode::OK);
    assert_eq!(act(&app, &f.parent, &id, "approve").await, StatusCode::OK);
    assert_eq!(balances(&app, &f).await, (2000, 1000));
    assert_eq!(act(&app, &f.parent, &id, "settle").await, StatusCode::OK);
    assert_eq!(act(&app, &f.parent, &id, "settle").await, StatusCode::OK);
    assert_eq!(balances(&app, &f).await, (1000, 1000));

    let history = get(
        &app,
        &format!("/v1/wallets/{}/transactions", f.wallet),
        &f.child,
    )
    .await;
    let amounts: Vec<i64> = history
        .as_array()
        .unwrap()
        .iter()
        .map(|e| e["amount"].as_i64().unwrap())
        .collect();
    assert_eq!(amounts, [-1000, 2000]);

    let (balance, entries): (i64, i64) = sqlx::query_as(
        "SELECT (SELECT sum(balance)::bigint FROM wallets),
                (SELECT sum(-e.amount)::bigint FROM ledger_entries e
                 JOIN ledger_accounts a ON a.id = e.account_id WHERE a.kind = 'wallet')",
    )
    .fetch_one(&db)
    .await
    .unwrap();
    assert_eq!(balance, entries, "projection matches the ledger");
    for statement in [
        "UPDATE ledger_entries SET amount = 1",
        "DELETE FROM ledger_transactions",
    ] {
        assert!(sqlx::query(statement).execute(&db).await.is_err());
    }
}

#[sqlx::test]
async fn two_approvals_cannot_spend_the_same_money(db: PgPool) {
    let app = app(db);
    let f = family(&app).await;
    credit(&app, &f, "credit-01", 1000).await;
    request(&app, &f, "request-01", 800).await;
    request(&app, &f, "request-02", 800).await;
    let open = get(&app, "/v1/withdrawals", &f.parent).await;

    let (first, second) = tokio::join!(
        act(&app, &f.parent, &open[0]["id"], "approve"),
        act(&app, &f.parent, &open[1]["id"], "approve"),
    );
    let mut got = [first.as_u16(), second.as_u16()];
    got.sort_unstable();
    assert_eq!(got, [200, 409]);
    assert_eq!(balances(&app, &f).await, (1000, 200));
    assert_eq!(
        request(&app, &f, "request-03", 300).await,
        StatusCode::CONFLICT
    );
}

#[sqlx::test]
async fn cancelling_releases_the_reservation(db: PgPool) {
    let app = app(db);
    let f = family(&app).await;
    credit(&app, &f, "credit-01", 1000).await;
    request(&app, &f, "request-01", 1000).await;
    let id = get(&app, "/v1/withdrawals", &f.child).await[0]["id"].clone();
    act(&app, &f.parent, &id, "approve").await;
    assert_eq!(balances(&app, &f).await, (1000, 0));
    assert_eq!(act(&app, &f.child, &id, "cancel").await, StatusCode::OK);
    assert_eq!(balances(&app, &f).await, (1000, 1000));
}

#[sqlx::test]
async fn permissions_and_isolation(db: PgPool) {
    let app = app(db);
    let f = family(&app).await;
    let other = family(&app).await;
    credit(&app, &f, "credit-01", 1000).await;
    request(&app, &f, "request-01", 500).await;
    let id = get(&app, "/v1/withdrawals", &f.child).await[0]["id"].clone();

    // A child cannot credit, decide, or manage the family.
    let credits = format!("/v1/wallets/{}/credits", f.wallet);
    let body = json!({"amount": 5});
    assert_eq!(
        post(&app, &credits, &f.child, "credit-02", body.clone()).await,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        act(&app, &f.child, &id, "approve").await,
        StatusCode::FORBIDDEN
    );
    let member = json!({"name": "Eve", "role": "parent"});
    assert_eq!(
        post(&app, "/v1/members", &f.child, "", member).await,
        StatusCode::FORBIDDEN
    );

    // Another family sees nothing and touches nothing.
    assert_eq!(
        post(&app, &credits, &other.parent, "credit-03", body).await,
        StatusCode::NOT_FOUND
    );
    assert_eq!(
        act(&app, &other.parent, &id, "approve").await,
        StatusCode::NOT_FOUND
    );
    let history = format!("/v1/wallets/{}/transactions", f.wallet);
    let (status, _) = send(&app, "GET", &history, &other.child, "", Value::Null).await;
    assert_eq!(status, StatusCode::NOT_FOUND);

    // A revoked device is out at once; the one in hand cannot be revoked.
    let devices = get(&app, "/v1/devices", &f.parent).await;
    for device in devices.as_array().unwrap() {
        let path = format!("/v1/devices/{}/revoke", str_of(&device["id"]));
        let expected = if device["current"] == json!(true) {
            StatusCode::CONFLICT
        } else {
            StatusCode::NO_CONTENT
        };
        assert_eq!(
            post(&app, &path, &f.parent, "", Value::Null).await,
            expected
        );
    }
    let (status, _) = send(&app, "GET", "/v1/me", &f.child, "", Value::Null).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
}

#[sqlx::test]
async fn guessing_codes_is_throttled(db: PgPool) {
    let app = app(db);
    let guess = json!({"code": "0000000000", "device_name": "x"});
    let path = "/v1/invitations/redeem";
    for _ in 0..30 {
        let status = post(&app, path, "", "", guess.clone()).await;
        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }
    assert_eq!(
        post(&app, path, "", "", guess).await,
        StatusCode::TOO_MANY_REQUESTS
    );
}

#[sqlx::test]
async fn renaming_and_removing(db: PgPool) {
    let app = app(db);
    let f = family(&app).await;
    let other = family(&app).await;
    credit(&app, &f, "credit-01", 1000).await;
    let members = get(&app, "/v1/members", &f.parent).await;
    let me = str_of(&members[0]["id"]);
    let child = str_of(&members[1]["id"]);

    let name = json!({"name": "The Martins"});
    assert_eq!(
        post(&app, "/v1/family", &f.child, "", name.clone()).await,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        post(&app, "/v1/family", &f.parent, "", name).await,
        StatusCode::NO_CONTENT
    );
    assert_eq!(
        get(&app, "/v1/family", &f.child).await["name"],
        "The Martins"
    );

    let remove = |id: &str| format!("/v1/members/{id}/remove");
    for (path, token, expected) in [
        (remove(&me), &f.parent, StatusCode::CONFLICT),
        (remove(&me), &f.child, StatusCode::FORBIDDEN),
        (remove(&child), &other.parent, StatusCode::NOT_FOUND),
        (remove(&child), &f.parent, StatusCode::NO_CONTENT),
        (remove(&child), &f.parent, StatusCode::NOT_FOUND),
    ] {
        assert_eq!(post(&app, &path, token, "", Value::Null).await, expected);
    }

    let (status, _) = send(&app, "GET", "/v1/me", &f.child, "", Value::Null).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(get(&app, "/v1/wallets", &f.parent).await, json!([]));
    assert_eq!(
        credit(&app, &f, "credit-02", 5).await,
        StatusCode::NOT_FOUND
    );
}
