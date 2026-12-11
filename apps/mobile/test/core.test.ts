import assert from "node:assert/strict";
import { test } from "node:test";
import { ApiError, request } from "../src/core/api.ts";
import { languageOfLocale, setLanguage, t } from "../src/core/i18n.ts";
import { codeFromQr, inviteQr } from "../src/core/invite.ts";
import { formatAmount, parseAmount } from "../src/core/money.ts";
import { actionsFor } from "../src/core/withdrawals.ts";

test("amounts are read exactly, in cents", () => {
  assert.equal(parseAmount("12"), 1200);
  assert.equal(parseAmount(" 12,5 "), 1250);
  assert.equal(parseAmount("0.29"), 29);
  for (const bad of ["", "0", "-1", "1,234", "1e3", "abc", "1000001"]) {
    assert.equal(parseAmount(bad), null, bad);
  }
  setLanguage("fr");
  assert.equal(formatAmount(123456789), "1 234 567,89 €");
  assert.equal(formatAmount(-5), "-0,05 €");
  setLanguage("en");
  assert.equal(formatAmount(123456789), "€1,234,567.89");
});

test("the app speaks French to French phones, English to the others", () => {
  assert.equal(languageOfLocale("fr-BE"), "fr");
  assert.equal(languageOfLocale("nl-BE"), "en");
  setLanguage("fr");
  assert.equal(t("home.hello", { name: "Sam" }), "Salut Sam");
  setLanguage("en");
  assert.equal(t("home.hello", { name: "Sam" }), "Hi Sam");
});

test("a request sends the token and reports the server's error code", async () => {
  let sent: RequestInit | undefined;
  const fake = (async (_url: string, init: RequestInit) => {
    sent = init;
    return new Response('{"error":"insufficient_funds"}', { status: 409 });
  }) as typeof fetch;
  await assert.rejects(
    request("https://x", "POST", "/v1/withdrawals", { token: "t", body: {}, fetch: fake }),
    (e) => e instanceof ApiError && e.status === 409 && e.code === "insufficient_funds",
  );
  assert.equal((sent?.headers as Record<string, string>).authorization, "Bearer t");
});

test("an unreachable server is a network error", async () => {
  const fake = (async () => {
    throw new TypeError("offline");
  }) as typeof fetch;
  await assert.rejects(request("https://x", "GET", "/v1/me", { fetch: fake }), /network/);
});

test("only a parent decides", () => {
  assert.deepEqual(actionsFor("requested", "child"), ["cancel"]);
  assert.deepEqual(actionsFor("approved", "parent"), ["settle", "cancel"]);
  assert.deepEqual(actionsFor("settled", "parent"), []);
});

test("only a Moneybox QR code gives an invitation", () => {
  assert.equal(codeFromQr(inviteQr("KXFBSVDKGK")), "KXFBSVDKGK");
  for (const other of [
    "https://evil.test",
    "KXFBSVDKGK",
    "moneybox:short",
    "moneybox:KXFBSVDKGK1",
  ]) {
    assert.equal(codeFromQr(other), null, other);
  }
});
