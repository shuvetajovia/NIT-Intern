// All quantities are integer thousandths of the base unit; all money is integer paisa.
export const USERS = {
  admin: "admin",
  production: "production",
  salesmanA: "salesman",
  salesmanB: "salesman",
  auditor: "auditor",
  owner: "owner",
};
export const roundDiv = (a, b) =>
  Number((BigInt(a) + BigInt(b) / 2n) / BigInt(b));
export function integer(v, min = 0, max = 10000000) {
  if (!Number.isSafeInteger(v) || v < min || v > max)
    throw Error("Invalid numeric value");
  return v;
}
export function quantity(value, unit, base, carton = 20) {
  const factors = {
    kg: { kg: 1000, g: 1 },
    L: { L: 1000, ml: 1 },
    piece: { piece: 1000 },
    packet: { packet: 1000, carton: carton * 1000 },
  };
  const factor = factors[base]?.[unit];
  if (!factor) throw Error("Incompatible unit");
  const n = Math.round(Number(value) * factor);
  if (
    !Number.isFinite(Number(value)) ||
    Math.abs(n - Number(value) * factor) > 0.00001
  )
    throw Error("Quantity precision exceeds base unit");
  return integer(n, 1);
}
export function seed(now = new Date().toISOString()) {
  const s = {
    items: [
      ["flour", "Flour", "raw", "kg", 100000, 4200],
      ["oil", "Cooking oil", "raw", "L", 30000, 14000],
      ["spice", "Salt and spice mix", "raw", "kg", 5000, 20000],
      ["pouch", "200 g pouch", "packaging", "piece", 500000, 250],
      ["carton", "Carton · 20 packets", "packaging", "piece", 30000, 1500],
      ["murukku", "Murukku 200 g", "finished", "packet", 50000, 0],
    ].map(([id, name, kind, unit, opening, rate]) => ({
      id,
      name,
      kind,
      unit,
      opening,
      rate,
      price: id === "murukku" ? 5000 : 0,
      hsn: id === "murukku" ? "210690" : null,
      gst: 500,
      carton: 20,
    })),
    customers: [
      {
        id: "retailer-a",
        name: "Retailer A",
        state: "33",
        address: "Trichy, Tamil Nadu",
        gstin: "33ABCDE1234F1Z5",
      },
      {
        id: "distributor-b",
        name: "Distributor B",
        state: "29",
        address: "Bengaluru, Karnataka",
        gstin: "29ABCDE1234F1Z6",
      },
    ],
    suppliers: [{ id: "supplier-a", name: "Cauvery Ingredients (demo)" }],
    boms: [
      {
        product: "murukku",
        yield: 200000,
        tolerance: 3,
        lines: [
          { item: "flour", qty: 40000 },
          { item: "oil", qty: 10000 },
          { item: "spice", qty: 1200 },
          { item: "pouch", qty: 200000 },
          { item: "carton", qty: 10000 },
        ],
      },
    ],
    ledger: [],
    purchases: [],
    runs: [],
    orders: [],
    invoices: [],
    payments: [],
    credits: [],
    audit: [],
    requests: [],
  };
  for (const i of s.items)
    s.ledger.push({
      id: crypto.randomUUID(),
      item: i.id,
      qty: i.opening,
      value: roundDiv(i.opening * i.rate, 1000),
      source: "OPENING",
      date: now,
    });
  return s;
}
export const stock = (s, item) =>
  s.ledger.filter((x) => x.item === item).reduce((a, x) => a + x.qty, 0);
export const value = (s, item) =>
  s.ledger.filter((x) => x.item === item).reduce((a, x) => a + x.value, 0);
const find = (xs, id) => {
  const x = xs.find((x) => x.id === id);
  if (!x) throw Error("Record not found");
  return x;
};
function movement(s, item, qty, source, date, amount) {
  const balance = stock(s, item);
  if (balance + qty < 0)
    throw Error(
      `Insufficient ${find(s.items, item).name}: shortage ${(0 - balance - qty) / 1000}`,
    );
  const v = amount ?? (qty < 0 ? -roundDiv(-qty * value(s, item), balance) : 0);
  s.ledger.push({ id: crypto.randomUUID(), item, qty, value: v, source, date });
  return Math.abs(v);
}
export function shortages(s, order) {
  return order.lines
    .map((l) => ({
      item: l.item,
      shortage: Math.max(0, l.qty - stock(s, l.item)),
    }))
    .filter((x) => x.shortage);
}
export function totals(s, order) {
  let taxable = 0,
    cgst = 0,
    sgst = 0,
    igst = 0;
  const intra = find(s.customers, order.customer).state === "33";
  for (const l of order.lines) {
    const t = roundDiv(l.qty * l.price, 1000),
      rate = find(s.items, l.item).gst;
    taxable += t;
    if (intra) {
      const half = roundDiv(t * rate, 20000);
      cgst += half;
      sgst += half;
    } else igst += roundDiv(t * rate, 10000);
  }
  return { taxable, cgst, sgst, igst, total: taxable + cgst + sgst + igst };
}
export const outstanding = (s, i) =>
  i.cancelled
    ? 0
    : i.total -
      s.payments
        .filter((p) => p.invoice === i.id)
        .reduce((a, p) => a + p.amount, 0);
export function execute(
  s,
  actor,
  action,
  p = {},
  now = new Date().toISOString(),
) {
  const role = USERS[actor];
  const permissions = {
    purchase: ["admin", "production"],
    production: ["production", "admin"],
    overhead: ["production", "admin"],
    order: ["salesman", "admin"],
    approve: ["admin"],
    reject: ["admin"],
    editOrder: ["admin"],
    invoice: ["admin"],
    dispatch: ["admin"],
    payment: ["admin"],
    cancel: ["admin"],
    master: ["admin"],
  };
  if (!permissions[action]?.includes(role)) throw Error("Forbidden");
  const id = crypto.randomUUID(),
    date = now;
  let result = { id };
  const previous = p.id
    ? structuredClone(
        [...s.runs, ...s.orders, ...s.invoices].find((x) => x.id === p.id) ||
          null,
      )
    : null;
  if (action === "purchase") {
    const item = find(s.items, p.item);
    if (item.kind === "finished")
      throw Error("Purchase raw or packaging materials");
    find(s.suppliers, p.supplier);
    const qty = quantity(p.quantity, p.unit, item.unit),
      rate = integer(p.rate, 1);
    const amount = roundDiv(qty * rate, 1000);
    s.purchases.push({
      id,
      date,
      item: item.id,
      supplier: p.supplier,
      qty,
      rate,
      amount,
    });
    movement(s, item.id, qty, id, date, amount);
  }
  if (action === "production") {
    const bom = s.boms.find((b) => b.product === p.product);
    if (!bom) throw Error("BOM not found");
    const batches = integer(p.batches, 1, 1000),
      output = integer(p.output, 1) * 1000,
      damaged = integer(p.damaged) * 1000;
    let cost = 0;
    const lines = bom.lines.map((b) => {
      const item = find(s.items, b.item);
      const q = p.actual?.[b.item];
      if (q == null) throw Error("Enter every actual consumption");
      const actual = quantity(q, item.unit, item.unit);
      if (b.item === "pouch" && actual !== output + damaged)
        throw Error("Pouches must equal good output plus damaged pouches");
      const planned = b.qty * batches;
      const amount = movement(s, b.item, -actual, id, date);
      cost += amount;
      return {
        item: b.item,
        planned,
        actual,
        amount,
        variance: ((actual - planned) / planned) * 100,
        flag: Math.abs(actual - planned) * 100 > planned * bom.tolerance,
      };
    });
    const overhead = integer(p.labour || 0) + integer(p.power || 0),
      expected = bom.yield * batches;
    cost += overhead;
    const run = {
      id,
      date,
      product: p.product,
      batches,
      expected,
      output,
      damaged,
      lines,
      labour: p.labour || 0,
      power: p.power || 0,
      cost,
      costPerPacket: roundDiv(cost * 1000, output),
      variance: ((output - expected) / expected) * 100,
      flag: Math.abs(output - expected) * 100 > expected * bom.tolerance,
      batch: p.batch || id.slice(0, 8),
      expiry: p.expiry || null,
    };
    s.runs.push(run);
    movement(s, p.product, output, id, date, cost);
    result = run;
  }
  if (action === "overhead") {
    const r = find(s.runs, p.id);
    const labour = integer(p.labour),
      power = integer(p.power),
      delta = labour + power - r.labour - r.power;
    r.labour = labour;
    r.power = power;
    r.cost += delta;
    r.costPerPacket = roundDiv(r.cost * 1000, r.output);
    /* Financial cost amendment: stock not revalued after dispatch. */ r.overheadRevised = true;
    result = r;
  }
  if (action === "order") {
    find(s.customers, p.customer);
    if (!Array.isArray(p.lines) || !p.lines.length || p.lines.length > 50)
      throw Error("Add order lines");
    const seen = new Set();
    const lines = p.lines.map((l) => {
      const i = find(s.items, l.item);
      if (i.kind !== "finished" || seen.has(i.id))
        throw Error("Invalid or duplicate product");
      seen.add(i.id);
      return {
        item: i.id,
        qty: quantity(l.quantity, l.unit || "packet", i.unit, i.carton),
        price: i.price,
      };
    });
    s.orders.push({
      id,
      date,
      customer: p.customer,
      salesman: actor,
      status: "submitted",
      lines,
    });
  }
  if (
    ["approve", "reject", "editOrder", "invoice", "dispatch"].includes(action)
  ) {
    const o = find(s.orders, p.id);
    if (action === "editOrder") {
      if (o.status !== "submitted")
        throw Error("Only submitted orders can be edited");
      o.lines = o.lines.map((l) => ({
        ...l,
        qty: integer(p.quantity, 1) * 1000,
        price: integer(p.price, 1),
      }));
    }
    if (action === "approve") {
      if (o.status !== "submitted") throw Error("Order already processed");
      const short = shortages(s, o);
      if (short.length)
        throw Error(
          `Insufficient stock: shortage ${short.map((x) => x.shortage / 1000).join(", ")} packets`,
        );
      o.status = "approved";
    }
    if (action === "reject") {
      if (!["submitted", "approved"].includes(o.status))
        throw Error("Cannot reject invoiced order");
      o.status = "rejected";
    }
    if (action === "invoice") {
      if (o.status !== "approved") throw Error("Approve order first");
      const d = new Date(now),
        year = d.getUTCFullYear() - (d.getUTCMonth() < 3 ? 1 : 0),
        fy = `${year}-${String(year + 1).slice(-2)}`,
        seq = s.invoices.filter((i) => i.fy === fy).length + 1;
      const inv = {
        id,
        order: o.id,
        number: `SL/${fy}/${String(seq).padStart(4, "0")}`,
        fy,
        date,
        customer: o.customer,
        customerSnapshot: structuredClone(find(s.customers, o.customer)),
        lines: structuredClone(o.lines),
        ...totals(s, o),
        cancelled: false,
      };
      s.invoices.push(inv);
      o.status = "invoiced";
      result = inv;
    }
    if (action === "dispatch") {
      if (o.status !== "invoiced")
        throw Error("Invoice first; dispatch only once");
      for (const l of o.lines)
        movement(
          s,
          l.item,
          -l.qty,
          s.invoices.find((i) => i.order === o.id).id,
          date,
        );
      o.status = "dispatched";
      o.dispatchedAt = date;
    }
  }
  if (action === "payment") {
    const i = find(s.invoices, p.invoice),
      amount = integer(p.amount, 1);
    if (amount > outstanding(s, i)) throw Error("Payment exceeds outstanding");
    s.payments.push({
      id,
      date,
      invoice: i.id,
      customer: i.customer,
      amount,
      reference: String(p.reference || "Cash").slice(0, 120),
    });
  }
  if (action === "cancel") {
    const i = find(s.invoices, p.id),
      o = find(s.orders, i.order);
    if (
      i.cancelled ||
      o.status === "dispatched" ||
      s.payments.some((x) => x.invoice === i.id)
    )
      throw Error("Only unpaid, undispatched invoices may be cancelled");
    i.cancelled = true;
    i.cancelledAt = date;
    o.status = "cancelled";
    s.credits.push({
      id,
      date,
      invoice: i.id,
      customer: i.customer,
      number: `CN/${s.credits.length + 1}`,
      amount: i.total,
      taxable: i.taxable,
      cgst: i.cgst,
      sgst: i.sgst,
      igst: i.igst,
      total: i.total,
      reason: String(p.reason || "Cancelled"),
    });
  }
  if (action === "master") {
    const name = String(p.name || "").trim();
    if (!name || name.length > 100) throw Error("Name required");
    if (p.type === "customer") {
      if (!/^\d{2}$/.test(p.state)) throw Error("Use two-digit state code");
      s.customers.push({
        id,
        name,
        state: p.state,
        address: String(p.address || ""),
        gstin: String(p.gstin || ""),
      });
    } else if (p.type === "supplier") {
      s.suppliers.push({ id, name });
    } else if (p.type === "item") {
      if (
        !["raw", "packaging", "finished"].includes(p.kind) ||
        !["kg", "L", "piece", "packet"].includes(p.unit)
      )
        throw Error("Invalid item type or unit");
      s.items.push({
        id,
        name,
        kind: p.kind,
        unit: p.unit,
        opening: 0,
        rate: 0,
        price: integer(p.price || 0),
        gst: integer(p.gst || 500, 0, 2800),
        hsn: String(p.hsn || ""),
        carton: 20,
      });
    } else if (p.type === "bom") {
      find(s.items, p.product);
      if (!Array.isArray(p.lines) || !p.lines.length)
        throw Error("BOM needs materials");
      const seen = new Set();
      const lines = p.lines.map((l) => {
        const i = find(s.items, l.item);
        if (i.kind === "finished" || seen.has(i.id))
          throw Error("Invalid BOM material");
        seen.add(i.id);
        return { item: i.id, qty: quantity(l.quantity, i.unit, i.unit) };
      });
      s.boms = s.boms.filter((b) => b.product !== p.product);
      s.boms.push({
        product: p.product,
        yield: integer(p.yield, 1) * 1000,
        tolerance: 3,
        lines,
      });
    } else throw Error("Unknown master type");
  }
  s.audit.push({
    id,
    date,
    actor,
    action,
    input: structuredClone(p),
    previous,
    resultId: result.id,
  });
  return result;
}
export function visible(s, user) {
  const role = USERS[user];
  if (role === "salesman") {
    const orders = s.orders.filter((o) => o.salesman === user);
    return {
      items: s.items.filter((i) => i.kind === "finished"),
      customers: s.customers,
      orders,
      invoices: s.invoices.filter((i) => orders.some((o) => o.id === i.order)),
      ledger: [],
      runs: [],
      purchases: [],
      payments: [],
      boms: [],
      suppliers: [],
      credits: [],
      audit: [],
    };
  }
  if (role === "production")
    return {
      ...s,
      customers: [],
      orders: [],
      invoices: [],
      payments: [],
      credits: [],
      audit: s.audit.filter((a) =>
        ["production", "purchase", "overhead"].includes(a.action),
      ),
      requests: [],
    };
  return { ...s, requests: [] };
}
