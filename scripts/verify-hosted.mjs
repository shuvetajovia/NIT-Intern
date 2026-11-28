// Read a private Sites verification token from hidden stdin; never persist it.
import assert from "node:assert/strict";
const input = await new Promise((resolve) => {
  let value = "";
  if (process.stdin.isTTY) process.stdin.setRawMode(true);
  console.log("Ready for verification JSON on stdin (input is hidden).");
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", function read(chunk) {
    value += chunk;
    if (/[\r\n]/.test(value)) {
      process.stdin.off("data", read);
      if (process.stdin.isTTY) process.stdin.setRawMode(false);
      process.stdin.pause();
      resolve(JSON.parse(value));
    }
  });
});
const origin = input.origin;
const headers = input.token
  ? { "OAI-Sites-Authorization": `Bearer ${input.token}` }
  : {};
async function call(path, body, cookie) {
  const r = await fetch(origin + path, {
    method: body ? "POST" : "GET",
    headers: {
      ...headers,
      ...(cookie ? { cookie } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw Error("Non-JSON response: HTTP " + r.status);
  }
  return { r, data };
}
const health = await call("/health");
assert.equal(health.r.status, 200);
const login = await call("/api/login", {
  username: "admin",
  password: "SnackDemo2026!",
});
assert.equal(login.r.status, 200, JSON.stringify(login.data));
const cookie = login.r.headers.get("set-cookie").split(";")[0];
const state = await call("/api/state", null, cookie);
assert.equal(state.r.status, 200, JSON.stringify(state.data));
assert.equal(state.data.role, "admin");
assert.ok(state.data.state.items.length >= 6);
console.log(
  JSON.stringify({
    health: "passed",
    login: "passed",
    database: "passed",
    items: state.data.state.items.length,
    orders: state.data.state.orders.length,
    productionRuns: state.data.state.runs.length,
  }),
);
await call("/api/logout", {}, cookie);
