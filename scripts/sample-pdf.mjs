// Exercise the exact browser PDF writer without a browser or runtime dependencies.
import { createContext, runInContext } from "node:vm";
import { mkdirSync, writeFileSync } from "node:fs";
import { PAGE } from "../page.mjs";
import { seed, execute } from "../domain.mjs";
const s = seed();
const order = execute(s, "salesmanA", "order", {
  customer: "retailer-a",
  lines: [{ item: "murukku", quantity: 20 }],
});
execute(s, "admin", "approve", { id: order.id });
const invoice = execute(s, "admin", "invoice", { id: order.id });
let blob;
const context = createContext({
  document: {
    querySelector: () => ({ hidden: false }),
    createElement: () => ({ click() {} }),
  },
  window: { addEventListener() {} },
  navigator: { onLine: true },
  URL: {
    createObjectURL: (b) => {
      blob = b;
      return "sample";
    },
    revokeObjectURL() {},
  },
  Blob,
  setTimeout() {},
  console,
  state: s,
  sample: invoice,
});
const js = PAGE.match(/<script>([\s\S]*)<\/script>/)[1].replace(
  "refresh().then(sync).catch(login);",
  "",
);
runInContext(js, context);
runInContext("S=state;invoicePDF(sample)", context);
mkdirSync("output/pdf", { recursive: true });
writeFileSync(
  "output/pdf/sample-invoice.pdf",
  Buffer.from(await blob.arrayBuffer()),
);
console.log("Wrote output/pdf/sample-invoice.pdf using application PDF writer");
