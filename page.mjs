// Local/test HTML loader. Production builds inline the same assets into the Worker.
import { readFileSync } from "node:fs";
const read = (name) =>
  readFileSync(new URL("./web/" + name, import.meta.url), "utf8");
export const PAGE = read("index.html")
  .replace("/* APP_STYLES */", () => read("styles.css"))
  .replace("/* APP_SCRIPT */", () => read("app.js"));
