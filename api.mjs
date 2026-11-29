import { seed, execute, USERS, visible } from "./domain.mjs";
import { PAGE } from "./page.mjs";
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
export default {
  async fetch(req, env) {
    try {
      const url = new URL(req.url);
      if (url.pathname === "/")
        return new Response(PAGE, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-cache",
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy":
              "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'",
          },
        });
      if (url.pathname === "/health") return json({ ok: true, build: "origin-proxy-v2", origin: url.origin });
      if (!url.pathname.startsWith("/api/"))
        return new Response("Not found", { status: 404 });
      if (
        req.method === "POST" &&
        req.headers.get("origin") &&
        req.headers.get("origin") !== url.origin &&
        !(Array.isArray(env.TRUSTED_ORIGINS) && env.TRUSTED_ORIGINS.includes(req.headers.get("origin")))
      )
        return json({ error: `Origin rejected: received ${req.headers.get("origin")}; expected ${url.origin}. Check PUBLIC_ORIGIN and restart the server.` }, 403);
      const db = env.DB;
      if (url.pathname === "/api/login" && req.method === "POST") {
        const p = await req.json();
        if (
          !USERS[p.username] ||
          p.password !== (env.DEMO_PASSWORD || "SnackDemo2026!")
        )
          return json({ error: "Invalid login" }, 401);
        const token = crypto.randomUUID() + crypto.randomUUID();
        await db
          .prepare("INSERT INTO sessions(token,username,expires) VALUES(?,?,?)")
          .bind(token, p.username, Date.now() + 8 * 3600000)
          .run();
        return json({ user: p.username, role: USERS[p.username] }, 200, {
          "Set-Cookie": `session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${url.protocol === "https:" ? "; Secure" : ""}`,
        });
      }
      const token = req.headers
        .get("cookie")
        ?.match(/(?:^|;\s*)session=([^;]+)/)?.[1];
      const session = token
        ? await db
            .prepare(
              "SELECT username FROM sessions WHERE token=? AND expires>?",
            )
            .bind(token, Date.now())
            .first()
        : null;
      if (!session) return json({ error: "Please sign in" }, 401);
      const user = session.username;
      if (url.pathname === "/api/logout") {
        await db
          .prepare("DELETE FROM sessions WHERE token=?")
          .bind(token)
          .run();
        return json({ ok: true }, 200, {
          "Set-Cookie":
            "session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0",
        });
      }
      await db
        .prepare("INSERT OR IGNORE INTO factory(id,version,data) VALUES(1,0,?)")
        .bind(JSON.stringify(seed()))
        .run();
      if (url.pathname === "/api/state") {
        const row = await db
          .prepare("SELECT data,version FROM factory WHERE id=1")
          .first();
        return json({
          user,
          role: USERS[user],
          version: row.version,
          state: visible(JSON.parse(row.data), user),
        });
      }
      if (url.pathname === "/api/action" && req.method === "POST") {
        const { action, payload, key } = await req.json();
        if (typeof key !== "string" || key.length > 100)
          return json({ error: "Request key required" }, 400);
        for (let attempt = 0; attempt < 5; attempt++) {
          const row = await db
            .prepare("SELECT data,version FROM factory WHERE id=1")
            .first();
          const s = JSON.parse(row.data);
          if (s.requests.includes(user + ":" + key))
            return json({ ok: true, replayed: true });
          const result = execute(s, user, action, payload);
          s.requests.push(user + ":" + key);
          const update = await db
            .prepare(
              "UPDATE factory SET data=?,version=version+1 WHERE id=1 AND version=?",
            )
            .bind(JSON.stringify(s), row.version)
            .run();
          if (update.meta.changes === 1) return json({ ok: true, result });
        }
        return json(
          { error: "Another transaction was posted. Please retry." },
          409,
        );
      }
      return json({ error: "Not found" }, 404);
    } catch (e) {
      return json(
        { error: e.message || "Request failed" },
        e.message === "Forbidden" ? 403 : 400,
      );
    }
  },
};
