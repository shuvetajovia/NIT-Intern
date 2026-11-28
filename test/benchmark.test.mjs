import { test } from "node:test";
import assert from "node:assert/strict";
import {
  seed,
  execute,
  stock,
  shortages,
  outstanding,
  quantity,
  totals,
  visible,
} from "../domain.mjs";
const now = "2026-11-22T09:00:00.000Z";
function setup() {
  let s = seed(now);
  return {
    get s() {
      return s;
    },
    post(user, action, p) {
      const next = structuredClone(s);
      const result = execute(next, user, action, p, now);
      s = next;
      return result;
    },
  };
}
test("mandatory benchmark, including late overheads and insufficient stock", () => {
  const t = setup();
  t.post("production", "purchase", {
    item: "flour",
    supplier: "supplier-a",
    quantity: 60,
    unit: "kg",
    rate: 4500,
  });
  const r = t.post("production", "production", {
    product: "murukku",
    batches: 1,
    output: 188,
    damaged: 6,
    actual: { flour: 40, oil: 10.5, spice: 1.2, pouch: 194, carton: 9 },
  });
  assert.equal(stock(t.s, "flour"), 120000);
  assert.equal(stock(t.s, "oil"), 19500);
  assert.equal(stock(t.s, "pouch"), 306000);
  assert.equal(stock(t.s, "carton"), 21000);
  assert.equal(stock(t.s, "murukku"), 238000);
  assert.equal(r.variance, -6);
  assert.equal(r.flag, true);
  assert.equal(r.lines.find((x) => x.item === "oil").variance, 5);
  assert.equal(r.lines.find((x) => x.item === "oil").flag, true);
  assert.equal(r.lines.find((x) => x.item === "flour").amount, 172500);
  const o = t.post("salesmanA", "order", {
    customer: "retailer-a",
    lines: [{ item: "murukku", quantity: 150 }],
  });
  t.post("admin", "approve", { id: o.id });
  const invoice = t.post("admin", "invoice", { id: o.id });
  assert.deepEqual(
    [invoice.taxable, invoice.cgst, invoice.sgst, invoice.igst, invoice.total],
    [750000, 18750, 18750, 0, 787500],
  );
  t.post("admin", "dispatch", { id: o.id });
  assert.equal(stock(t.s, "murukku"), 88000);
  const b = t.post("salesmanB", "order", {
    customer: "distributor-b",
    lines: [{ item: "murukku", quantity: 120 }],
  });
  const order = t.s.orders.find((o) => o.id === b.id);
  assert.equal(shortages(t.s, order)[0].shortage, 32000);
  assert.throws(() => t.post("admin", "approve", { id: b.id }), /shortage 32/);
  assert.equal(totals(t.s, order).igst, 30000);
  t.post("admin", "payment", { invoice: invoice.id, amount: 400000 });
  assert.equal(outstanding(t.s, invoice), 387500);
  const cost = t.post("production", "overhead", {
    id: r.id,
    labour: 120000,
    power: 60000,
  });
  assert.equal(cost.cost, 585500);
  assert.equal(cost.costPerPacket, 3114);
  assert.equal(t.s.audit.length, 9);
});
test("unit conversion and invalid values", () => {
  assert.equal(quantity(40000, "g", "kg"), 40000);
  assert.equal(quantity(7.5, "carton", "packet"), 150000);
  assert.equal(quantity(10500, "ml", "L"), 10500);
  assert.throws(() => quantity(1, "kg", "L"));
  assert.throws(() => quantity(-3, "kg", "kg"));
  assert.throws(() => quantity("x", "kg", "kg"));
  assert.throws(() => quantity(0.0001, "kg", "kg"));
});
test("permissions, visibility, rollback, double dispatch and overpayment", () => {
  const t = setup();
  assert.throws(() => t.post("auditor", "purchase", {}), /Forbidden/);
  assert.throws(() => t.post("salesmanA", "approve", {}), /Forbidden/);
  const before = JSON.stringify(t.s);
  assert.throws(
    () =>
      t.post("production", "production", {
        product: "murukku",
        batches: 1,
        output: 188,
        damaged: 6,
        actual: { flour: 40, oil: 50, spice: 1.2, pouch: 194, carton: 9 },
      }),
    /Insufficient/,
  );
  assert.equal(JSON.stringify(t.s), before);
  const o = t.post("salesmanA", "order", {
    customer: "retailer-a",
    lines: [{ item: "murukku", quantity: 20 }],
  });
  assert.equal(visible(t.s, "salesmanB").orders.length, 0);
  t.post("admin", "approve", { id: o.id });
  const i = t.post("admin", "invoice", { id: o.id });
  t.post("admin", "dispatch", { id: o.id });
  assert.throws(() => t.post("admin", "dispatch", { id: o.id }));
  assert.throws(() =>
    t.post("admin", "payment", { invoice: i.id, amount: i.total + 1 }),
  );
  assert.throws(() => t.post("admin", "cancel", { id: i.id }));
});
test("credit notes preserve invoices and audit trail", () => {
  const t = setup();
  const o = t.post("salesmanA", "order", {
    customer: "retailer-a",
    lines: [{ item: "murukku", quantity: 10 }],
  });
  t.post("admin", "approve", { id: o.id });
  const i = t.post("admin", "invoice", { id: o.id });
  t.post("admin", "cancel", {
    id: i.id,
    reason: "Customer cancelled before dispatch",
  });
  assert.equal(t.s.invoices.length, 1);
  assert.equal(t.s.credits[0].amount, i.total);
  assert.equal(outstanding(t.s, t.s.invoices[0]), 0);
  assert.equal(stock(t.s, "murukku"), 50000);
});
test("concurrent approvals do not allow overselling at dispatch", () => {
  const t = setup();
  const ids = [1, 2].map(
    () =>
      t.post("salesmanA", "order", {
        customer: "retailer-a",
        lines: [{ item: "murukku", quantity: 40 }],
      }).id,
  );
  for (const id of ids) {
    t.post("admin", "approve", { id });
    t.post("admin", "invoice", { id });
  }
  t.post("admin", "dispatch", { id: ids[0] });
  assert.throws(
    () => t.post("admin", "dispatch", { id: ids[1] }),
    /Insufficient/,
  );
  assert.equal(stock(t.s, "murukku"), 10000);
});
