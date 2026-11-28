import { mkdirSync, readFileSync, writeFileSync, cpSync } from "node:fs";
import { PAGE } from "../page.mjs";
mkdirSync("dist/server", { recursive: true });
mkdirSync("dist/.openai", { recursive: true });
let source =
  "export const PAGE = " +
  JSON.stringify(PAGE) +
  ";\n" +
  ["domain.mjs", "api.mjs"]
    .map((f) =>
      readFileSync(f, "utf8").replace(
        /^import[\s\S]*?from ['"][^'"]+['"];?\r?\n/gm,
        "",
      ),
    )
    .join("\n");
writeFileSync("dist/server/index.js", source);
cpSync(".openai/hosting.json", "dist/.openai/hosting.json");
console.log("Built self-contained Worker");
