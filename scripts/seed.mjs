// Use a distinct fresh database, never overwrite posted transactions.
import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync } from "node:fs";
import { seed } from "../domain.mjs";
mkdirSync("data", { recursive: true });
const path = process.argv[2] || "data/factory.sqlite";
const db = new DatabaseSync(path);
if (!db.prepare("SELECT name FROM sqlite_master WHERE name='factory'").get())
  db.exec(readFileSync("drizzle/0000_aggregate.sql", "utf8"));
if (db.prepare("SELECT id FROM factory").get())
  throw Error("Database already seeded; choose a new database path.");
db.prepare("INSERT INTO factory(id,version,data) VALUES(1,0,?)").run(
  JSON.stringify(seed()),
);
db.close();
console.log("Seeded " + path);
