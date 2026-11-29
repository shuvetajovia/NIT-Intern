import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync } from "node:fs";
import { createServer } from "node:http";
import app from "./api.mjs";
import { requestOrigin, trustedOrigins } from "./runtime.mjs";
mkdirSync("data", { recursive: true });
const sqlite = new DatabaseSync(process.env.DB_PATH || "data/factory.sqlite");
sqlite.exec("PRAGMA journal_mode=WAL");
sqlite.exec("PRAGMA busy_timeout=5000");
if (
  !sqlite.prepare("SELECT name FROM sqlite_master WHERE name='factory'").get()
)
  sqlite.exec(readFileSync("drizzle/0000_aggregate.sql", "utf8"));
export const DB = {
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
        const r = sqlite.prepare(sql).run(...values);
        return { meta: { changes: Number(r.changes) } };
      },
    };
    return p;
  },
};
const port = Number(process.env.PORT || 3000);
createServer(async (req, res) => {
  try {
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 1000000) throw Error("Request too large");
    }
    const result = await app.fetch(
      new Request(`${requestOrigin(req.headers.host, process.env, port)}${req.url}`, {
        method: req.method,
        headers: req.headers,
        body: ["GET", "HEAD"].includes(req.method) ? undefined : body,
      }),
      { DB, DEMO_PASSWORD: process.env.DEMO_PASSWORD, TRUSTED_ORIGINS: trustedOrigins(req.headers.host, process.env, port) },
    );
    res.writeHead(result.status, Object.fromEntries(result.headers));
    res.end(Buffer.from(await result.arrayBuffer()));
  } catch (e) {
    res.writeHead(500);
    res.end("Server error");
  }
}).listen(port, "0.0.0.0", () =>
  console.log(`SnackLedger: http://localhost:${port} | Public origin: ${requestOrigin(`localhost:${port}`, process.env, port)} | origin-proxy-v2`),
);
