import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";
import app from "../api.mjs";
import { PAGE } from "../page.mjs";
function db() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(
    readFileSync(
      new URL("../drizzle/0000_aggregate.sql", import.meta.url),
      "utf8",
    ),
  );
  return {
    prepare(sql) {
      let values = [];
      const p = {
        bind(...v) {
          values = v;
          return p;
        },
        async first() {
          return sqlite.prepare(sql).get(...values) || null;
        },
        async run() {
          return {
            meta: {
              changes: Number(sqlite.prepare(sql).run(...values).changes),
            },
          };
        },
      };
      return p;
    },
  };
}
test("API sessions, persistence, idempotency, role enforcement and lost-update protection", async () => {
  const DB = db();
  const call = (path, body, cookie, origin) =>
    app.fetch(
      new Request("https://factory.test/api/" + path, {
        method: body ? "POST" : "GET",
        headers: {
          ...(cookie ? { cookie } : {}),
          ...(origin ? { origin } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      }),
      { DB },
    );
  assert.equal((await call("state")).status, 401);
  assert.equal(
    (await call("login", { username: "admin", password: "wrong" })).status,
    401,
  );
  const login = await call("login", {
      username: "admin",
      password: "SnackDemo2026!",
    }),
    cookie = login.headers.get("set-cookie").split(";")[0];
  assert.match(login.headers.get("set-cookie"), /HttpOnly/);
  assert.equal((await call("state", null, cookie)).status, 200);
  const request = {
    action: "purchase",
    payload: {
      item: "flour",
      supplier: "supplier-a",
      quantity: 60,
      unit: "kg",
      rate: 4500,
    },
    key: "unique-1",
  };
  await Promise.all([
    call("action", request, cookie),
    call("action", request, cookie),
  ]);
  let s = (await (await call("state", null, cookie)).json()).state;
  assert.equal(s.purchases.length, 1);
  assert.equal(
    (await call("action", request, cookie, "https://evil.example")).status,
    403,
  );
  const salesCookie = (
    await call("login", { username: "salesmanA", password: "SnackDemo2026!" })
  ).headers
    .get("set-cookie")
    .split(";")[0];
  assert.equal(
    (await call("action", { ...request, key: "not-allowed" }, salesCookie))
      .status,
    403,
  );
  assert.equal(
    (await (await call("state", null, salesCookie)).json()).state.purchases
      .length,
    0,
  );
  await Promise.all([
    call("action", { ...request, key: "parallel-a" }, cookie),
    call("action", { ...request, key: "parallel-b" }, cookie),
  ]);
  s = (await (await call("state", null, cookie)).json()).state;
  assert.equal(s.purchases.length, 3);
  assert.equal(s.audit.length, 3);
  assert.equal(
    s.ledger.filter((l) => l.item === "flour").reduce((a, l) => a + l.qty, 0),
    280000,
  );
  await call("logout", {}, cookie);
  assert.equal((await call("state", null, cookie)).status, 401);
});
test("embedded client script parses", () => {
  new Script(PAGE.match(/<script>([\s\S]*)<\/script>/)[1]);
});
