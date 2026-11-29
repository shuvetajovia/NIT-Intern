import { test } from "node:test";
import assert from "node:assert/strict";
import { requestOrigin } from "../runtime.mjs";
import app from "../api.mjs";
test("local and configured deployment origins", () => {
  assert.equal(requestOrigin("localhost:3000"), "http://localhost:3000");
  assert.equal(requestOrigin("localhost:3000", {PUBLIC_ORIGIN:"https://demo.example/"}), "https://demo.example");
});
test("Codespaces HTTPS login passes the origin check and sets a secure cookie", async () => {
  const env={CODESPACES:"true",CODESPACE_NAME:"demo-name",GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:"app.github.dev"};
  const origin=requestOrigin("localhost:3000",env);
  assert.equal(origin,"https://demo-name-3000.app.github.dev");
  const DB={prepare(){return {bind(){return {async run(){return {meta:{changes:1}}}}}}}};
  const response=await app.fetch(new Request(origin+"/api/login",{method:"POST",headers:{origin},body:JSON.stringify({username:"admin",password:"SnackDemo2026!"})}),{DB});
  assert.equal(response.status,200);
  assert.match(response.headers.get("set-cookie"),/Secure/);
  const denied=await app.fetch(new Request(origin+"/api/login",{method:"POST",headers:{origin:"https://other.example"},body:"{}"}),{DB});
  assert.equal(denied.status,403);
});
