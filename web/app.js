let S,
  user,
  role,
  tab = "Overview",
  report = "Sales register";
let from = new Date().toISOString().slice(0, 7) + "-01",
  to = new Date().toISOString().slice(0, 10);
const app = document.querySelector("#app");
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const money = (n) =>
  "₹" +
  (n / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const qty = (n) =>
  (n / 1000).toLocaleString("en-IN", { maximumFractionDigits: 3 });
const date = (d) => new Date(d).toLocaleDateString("en-IN");
const item = (id) => S.items.find((x) => x.id === id) || { name: id, unit: "" };
const customer = (id) => S.customers.find((x) => x.id === id)?.name || id;
const stock = (id) =>
  S.ledger.filter((x) => x.item === id).reduce((a, x) => a + x.qty, 0);
const balance = (i) =>
  i.cancelled
    ? 0
    : i.total -
      S.payments
        .filter((p) => p.invoice === i.id)
        .reduce((a, p) => a + p.amount, 0);
const short = (o) =>
  o.lines.reduce((a, l) => a + Math.max(0, l.qty - stock(l.item)), 0);
const allowed = (roles) => roles.includes(role);
const badge = (s, kind = "") =>
  '<span class="pill ' + kind + '">' + esc(s) + "</span>";
const field = (label, name, value = "", type = "number", extra = "") =>
  "<label>" +
  label +
  '</label><input aria-label="' + esc(label) + '" name="' +
  name +
  '" type="' +
  type +
  '" value="' +
  esc(value) +
  '" ' +
  extra +
  " required>";
const options = (list, key = "id", name = "name") =>
  list
    .map(
      (x) =>
        '<option value="' + esc(x[key]) + '">' + esc(x[name]) + "</option>",
    )
    .join("");
const select = (label, name, list) =>
  "<label>" +
  label +
  '</label><select aria-label="' + esc(label) + '" name="' +
  name +
  '">' +
  options(list) +
  "</select>";
const table = (heads, rows) =>
  '<div class="tablewrap"><table><thead><tr>' +
  heads.map((h) => "<th>" + esc(h) + "</th>").join("") +
  "</tr></thead><tbody>" +
  (rows.length
    ? rows
        .map(
          (row) =>
            "<tr>" + row.map((c) => "<td>" + c + "</td>").join("") + "</tr>",
        )
        .join("")
    : '<tr><td colspan="' +
      heads.length +
      '" class="empty">No records yet. Transactions appear here as they are posted.</td></tr>') +
  "</tbody></table></div>";
function toast(t, error = false) {
  const el = document.querySelector("#toast");
  el.textContent = t;
  el.className = error ? "error" : "";
  el.hidden = false;
  setTimeout(() => (el.hidden = true), 6000);
}
async function api(path, data) {
  const r = await fetch("/api/" + path, {
    method: data ? "POST" : "GET",
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
  });
  const j = await r.json();
  if (!r.ok) { const error=Error(j.error); error.status=r.status; throw error; }
  return j;
}
async function refresh() {
  const r = await api("state");
  S = r.state;
  user = r.user;
  role = r.role;
  render();
}
async function action(name, payload, key = crypto.randomUUID()) {
  try {
    await api("action", { action: name, payload, key });
    await refresh();
    toast("Transaction posted successfully");
  } catch (e) {
    toast(e.message, true);
    throw e;
  }
}
function login() {
  app.innerHTML =
    '<div class="login"><section class="intro"><div class="brand">Snack<span>Ledger</span></div><h1>From factory floor<br>to financial clarity.</h1><p>One connected workspace for orders, production, stock and your monthly audit.</p><div class="flow"><p>Recipes &amp; production</p><p>Orders &amp; GST billing</p><p>Traceable stock &amp; costing</p></div></section><form id="login"><div class="eyebrow">Factory workspace</div><h2>Welcome back</h2><p class="muted">Sign in with a demo role to explore the workflow.</p>' +
    select("Your role", "username", [
      { id: "admin", name: "Factory admin" },
      { id: "production", name: "Production supervisor" },
      { id: "salesmanA", name: "Salesman A" },
      { id: "salesmanB", name: "Salesman B" },
      { id: "auditor", name: "Accountant / auditor" },
      { id: "owner", name: "Owner" },
    ]) +
    field("Password", "password", "SnackDemo2026!", "password") +
    '<div class="actions"><button>Sign in</button></div><p class="muted">Demo password: <code>SnackDemo2026!</code><br>Shared demonstration data. Use invented information only.</p></form></div>';
  document.querySelector("#login").onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api("login", Object.fromEntries(new FormData(e.target)));
      tab = "Overview";
      await refresh();
      await sync();
    } catch (e) {
      toast(e.message, true);
    }
  };
}
const tabs = () =>
  role === "salesman"
    ? ["Overview", "Orders"]
    : role === "production"
      ? ["Overview", "Production", "Purchases", "Inventory", "Recipes"]
      : role === "auditor"
        ? [
            "Overview",
            "Reports",
            "Inventory",
            "Production",
            "Recipes",
            "Audit trail",
          ]
        : role === "owner"
          ? [
              "Overview",
              "Reports",
              "Inventory",
              "Production",
              "Recipes",
              "Audit trail",
            ]
          : [
              "Overview",
              "Orders",
              "Production",
              "Purchases",
              "Inventory",
              "Reports",
              "Recipes",
              "Masters",
              "Audit trail",
            ];
function render() {
  if (!tabs().includes(tab)) tab = "Overview";
  app.innerHTML =
    '<div class="shell"><aside><div class="brand">Snack<span>Ledger</span></div><p class="tagline">ORDER TO AUDIT</p><nav>' +
    tabs()
      .map(
        (t) =>
          '<button data-tab="' +
          t +
          '" class="' +
          (tab === t ? "active" : "") +
          '">' +
          t +
          "</button>",
      )
      .join("") +
    "</nav><footer><div>" +
    esc(user) +
    '</div><p class="muted" style="color:#a0c2ba">' +
    esc(role) +
    ' access</p><button class="secondary" data-logout>Sign out</button></footer></aside><main class="main"><header class="top"><div><div class="eyebrow">Cauvery Snacks · Tamil Nadu</div><h1>' +
    tab +
    '</h1><div class="muted">' +
    ({
      Overview:
        "A clear view of your factory, from first order to final report.",
      Orders: "Capture once. Verify, invoice and dispatch with confidence.",
      Production: "Turn recipes into traceable batches and actual costs.",
      Inventory: "Every receipt and issue, linked to its source.",
      Reports: "Your month-end records, ready for review.",
    }[tab] || "Connected records for your factory.") +
    '</div></div><button class="secondary" data-logout>Sign out</button></header>' +
    {
      Overview: overview,
      Orders: orders,
      Production: production,
      Purchases: purchases,
      Inventory: inventory,
      Reports: reports,
      Recipes: recipes,
      Masters: masters,
      "Audit trail": audit,
    }[tab]() +
    "</main></div>";
  bind();
}
function overview() {
  if (role === "salesman")
    return (
      '<div class="card hero"><div><h2>Your route, connected to the factory</h2><p>Place an order in packets or cartons. Track every step here.</p></div><button data-tab="Orders">Take an order</button></div><div class="card"><h2>Your customer-wise sales</h2>' +
      table(
        ["Customer", "Orders", "Invoiced value"],
        S.customers.map((c) => [
          esc(c.name),
          S.orders.filter((o) => o.customer === c.id).length,
          money(
            S.invoices
              .filter((i) => i.customer === c.id && !i.cancelled)
              .reduce((a, i) => a + i.total, 0),
          ),
        ]),
      ) +
      "</div>" +
      orderTable()
    );
  const receivable = S.invoices.reduce((a, i) => a + balance(i), 0),
    latest = S.runs.at(-1),
    alerts = S.runs.filter((r) => r.flag || r.lines.some((l) => l.flag));
  return (
    '<div class="stats">' +
    [
      [
        "Orders today",
        S.orders.filter((o) => o.date.slice(0, 10) === to).length,
        "All sales channels",
      ],
      [
        "Finished packets",
        qty(
          S.items
            .filter((i) => i.kind === "finished")
            .reduce((a, i) => a + stock(i.id), 0),
        ),
        "Available to dispatch",
      ],
      ["Outstanding", money(receivable), "Customer receivables"],
      [
        "Latest cost / packet",
        latest ? money(latest.costPerPacket) : "—",
        "Actual material + overhead",
      ],
    ]
      .map(
        ([label, n, sub]) =>
          '<div class="stat"><small>' +
          label +
          "</small><strong>" +
          n +
          "</strong><small>" +
          sub +
          "</small></div>",
      )
      .join("") +
    '</div><div class="card hero"><div><span class="pill">LIVE FACTORY LEDGER</span><h2 style="margin:18px 0 0">Every packet has a story.</h2><p>Follow materials through production, dispatch and collections.</p></div><div><strong style="font-size:40px">' +
    S.runs.length +
    '</strong><p>production batches posted</p></div></div><div class="grid"><section class="card"><h2>Production attention</h2>' +
    (alerts.length
      ? alerts
          .map(
            (r) =>
              '<div style="margin-bottom:18px"><div class="split"><b>' +
              esc(item(r.product).name) +
              "</b>" +
              badge(r.variance.toFixed(1) + "% yield", "warn") +
              '</div><p class="muted">' +
              qty(r.output) +
              " good / " +
              qty(r.expected) +
              " expected · Batch " +
              esc(r.batch) +
              "</p>" +
              r.lines
                .filter((l) => l.flag)
                .map((l) =>
                  badge(
                    item(l.item).name + " " + l.variance.toFixed(1) + "%",
                    "warn",
                  ),
                )
                .join(" ") +
              "</div>",
          )
          .join("")
      : '<p class="muted">No variance alerts. Post a production run to compare actual usage with the recipe.</p>') +
    '</section><section class="card"><h2>Stock at a glance</h2>' +
    S.items
      .map(
        (i) =>
          '<div class="split" style="padding:10px 0;border-bottom:1px solid #edf1f2"><span>' +
          esc(i.name) +
          "</span><b>" +
          qty(stock(i.id)) +
          " " +
          i.unit +
          "</b></div>",
      )
      .join("") +
    "</section></div>"
  );
}
function orderTable() {
  return (
    '<section class="card"><h2>Order pipeline</h2>' +
    table(
      [
        "Customer / reference",
        "Products",
        "Value before tax",
        "Status",
        "Actions",
      ],
      S.orders
        .slice()
        .reverse()
        .map((o) => {
          const inv = S.invoices.find((i) => i.order === o.id),
            sh = role === "salesman" ? 0 : short(o);
          let buttons = "";
          if (role === "admin") {
            if (o.status === "submitted")
              buttons =
                '<button data-command="approve" data-id="' +
                o.id +
                '">Approve</button><button class="secondary" data-edit="' +
                o.id +
                '">Edit</button><button class="danger" data-command="reject" data-id="' +
                o.id +
                '">Reject</button>';
            if (o.status === "approved")
              buttons =
                '<button data-command="invoice" data-id="' +
                o.id +
                '">Raise invoice</button>';
            if (o.status === "invoiced")
              buttons =
                '<button data-command="dispatch" data-id="' +
                o.id +
                '">Dispatch</button>';
            if (inv && !inv.cancelled) {
              buttons +=
                '<button class="secondary" data-pay="' +
                inv.id +
                '">Payment</button>';
              if (o.status === "invoiced")
                buttons +=
                  '<button class="danger" data-cancel="' +
                  inv.id +
                  '">Credit note</button>';
            }
          }
          if (inv)
            buttons +=
              '<button class="secondary" data-invoice="' +
              inv.id +
              '">Invoice PDF</button><button class="secondary" data-share="' +
              inv.id +
              '">Share summary</button>';
          return [
            esc(customer(o.customer)) +
              "<small>" +
              esc(o.salesman) +
              " · " +
              date(o.date) +
              " · " +
              o.id.slice(0, 8) +
              "</small>",
            o.lines
              .map((l) => qty(l.qty) + " × " + esc(item(l.item).name))
              .join("<br>"),
            money(
              o.lines.reduce(
                (a, l) => a + Math.round((l.qty * l.price) / 1000),
                0,
              ),
            ),
            badge(o.status) +
              (sh && ["submitted", "approved"].includes(o.status)
                ? '<small style="color:#a15415">Shortage: ' +
                  qty(sh) +
                  " packets</small>"
                : ""),
            buttons || "—",
          ];
        }),
    ) +
    "</section>"
  );
}
function orders() {
  return (
    (allowed(["salesman", "admin"])
      ? '<section class="card"><h2>New sales order</h2><form id="order"><div class="grid"><div>' +
        select("Customer", "customer", S.customers) +
        select(
          "Product",
          "item",
          S.items.filter((i) => i.kind === "finished"),
        ) +
        "</div><div>" +
        field("Quantity", "quantity", 150, "number", 'min="1" step="1"') +
        select("Unit", "unit", [
          { id: "packet", name: "Packets" },
          { id: "carton", name: "Cartons · 20 packets" },
        ]) +
        '</div></div><p class="muted">Prices come from the product master. Tax is calculated at invoicing by place of supply.</p><button>Submit order</button><span class="muted" style="margin-left:15px">' +
        queue().filter((q) => q.user === user).length +
        " offline orders waiting</span></form></section>"
      : "") + orderTable()
  );
}
function production() {
  const bom = S.boms[0];
  let form = "";
  if (allowed(["admin", "production"]) && bom) {
    form =
      '<section class="card"><h2>Record a production run</h2><form id="production">' +
      select(
        "Product / recipe",
        "product",
        S.boms.map((b) => ({ id: b.product, name: item(b.product).name })),
      ) +
      '<div class="row">' +
      [
        "<div>" +
          field("Batches", "batches", 1, "number", 'min="1"') +
          "</div>",
        "<div>" +
          field("Good packets", "output", 188, "number", 'min="1"') +
          "</div>",
        "<div>" +
          field("Damaged pouches", "damaged", 6, "number", 'min="0"') +
          "</div>",
      ].join("") +
      '</div><div id="actuals">' +
      actualFields(bom) +
      '</div><div class="row"><div>' +
      field("Labour (₹)", "labour", 0, "number", 'min="0" step="0.01"') +
      "</div><div>" +
      field("Gas / power (₹)", "power", 0, "number", 'min="0" step="0.01"') +
      '</div></div><div class="row"><div>' +
      field(
        "Batch number",
        "batch",
        "MUR-" + new Date().toISOString().slice(0, 10),
        "text",
      ) +
      "</div><div>" +
      field(
        "Expiry date",
        "expiry",
        new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10),
        "date",
      ) +
      '</div></div><p class="muted">Posting consumes all listed materials and adds good packets in one transaction. Posted runs are immutable; overhead revisions are audited.</p><button>Post production run</button></form></section>';
  }
  return (
    form +
      S.runs
        .slice()
        .reverse()
        .map(
          (r) =>
            '<section class="card"><div class="split"><div><h2>' +
            esc(item(r.product).name) +
            " · " +
            esc(r.batch) +
            '</h2><p class="muted">' +
            date(r.date) +
            " · expiry " +
            esc(r.expiry || "Not recorded") +
            "</p></div>" +
            badge(r.variance.toFixed(1) + "% yield", r.flag ? "warn" : "") +
            '</div><div class="stats">' +
            [
              ["Good output", qty(r.output) + " packets"],
              ["Expected", qty(r.expected) + " packets"],
              ["Run cost", money(r.cost)],
              ["Cost / packet", money(r.costPerPacket)],
            ]
              .map(
                ([l, v]) =>
                  '<div class="stat"><small>' +
                  l +
                  '</small><strong style="font-size:22px">' +
                  v +
                  "</strong></div>",
              )
              .join("") +
            "</div>" +
            table(
              ["Material", "Planned", "Actual", "Variance", "Cost"],
              r.lines.map((l) => [
                esc(item(l.item).name),
                qty(l.planned) + " " + item(l.item).unit,
                qty(l.actual) + " " + item(l.item).unit,
                badge(l.variance.toFixed(1) + "%", l.flag ? "warn" : ""),
                money(l.amount),
              ]),
            ) +
            '<p class="muted">Damaged pouches: ' +
            qty(r.damaged) +
            " · Labour " +
            money(r.labour) +
            " · Gas / power " +
            money(r.power) +
            " · Margin before tax " +
            money(item(r.product).price - r.costPerPacket) +
            " / packet</p>" +
            (allowed(["admin", "production"])
              ? '<button class="secondary" data-overhead="' +
                r.id +
                '">Revise overheads</button>'
              : "") +
            "</section>",
        )
        .join("") ||
    '<section class="card empty">No production runs posted.</section>'
  );
}
function actualFields(b) {
  return (
    '<h3>Actual consumption <span class="muted">· standard for one batch shown below</span></h3><div class="grid">' +
    b.lines
      .map(
        (l) =>
          "<div>" +
          field(
            item(l.item).name + " (" + item(l.item).unit + ")",
            "actual_" + l.item,
            l.item === "oil"
              ? 10.5
              : l.item === "pouch"
                ? 194
                : l.item === "carton"
                  ? 9
                  : l.qty / 1000,
            "number",
            'min="0.001" step="0.001"',
          ) +
          '<div class="muted" style="margin-top:6px">Standard: ' +
          qty(l.qty) +
          " " +
          item(l.item).unit +
          "</div></div>",
      )
      .join("") +
    "</div>"
  );
}
function purchases() {
  return (
    '<section class="card"><h2>Receive raw &amp; packaging materials</h2><form id="purchase"><div class="grid"><div>' +
    select("Supplier", "supplier", S.suppliers) +
    select(
      "Material",
      "item",
      S.items.filter((i) => i.kind !== "finished"),
    ) +
    "</div><div>" +
    field("Quantity", "quantity", 60, "number", 'min="0.001" step="0.001"') +
    select("Unit", "unit", [
      { id: "kg", name: "kg" },
      { id: "g", name: "g" },
      { id: "L", name: "litres" },
      { id: "ml", name: "ml" },
      { id: "piece", name: "pieces" },
    ]) +
    field(
      "Rate per base unit (₹)",
      "rate",
      45,
      "number",
      'min="0.01" step="0.01"',
    ) +
    '</div></div><div class="actions"><button>Post receipt</button></div></form></section><section class="card"><h2>Purchase register</h2>' +
    table(
      ["Date", "Material", "Quantity", "Rate", "Amount"],
      S.purchases.map((p) => [
        date(p.date),
        esc(item(p.item).name),
        qty(p.qty) + " " + item(p.item).unit,
        money(p.rate),
        money(p.amount),
      ]),
    ) +
    "</section>"
  );
}
function inventory() {
  return (
    '<section class="card"><h2>Current stock</h2>' +
    table(
      ["Item", "Category", "Opening", "Receipts", "Issues", "Closing"],
      S.items.map((i) => {
        const rows = S.ledger.filter((l) => l.item === i.id);
        return [
          esc(i.name),
          badge(i.kind),
          qty(i.opening) + " " + i.unit,
          qty(
            rows
              .filter((l) => l.source !== "OPENING" && l.qty > 0)
              .reduce((a, l) => a + l.qty, 0),
          ),
          qty(-rows.filter((l) => l.qty < 0).reduce((a, l) => a + l.qty, 0)),
          "<b>" + qty(stock(i.id)) + " " + i.unit + "</b>",
        ];
      }),
    ) +
    '</section><section class="card"><h2>Stock movement ledger</h2>' +
    table(
      ["Date", "Item", "Movement", "Value", "Source document"],
      S.ledger
        .slice()
        .reverse()
        .map((l) => [
          date(l.date),
          esc(item(l.item).name),
          (l.qty > 0 ? "+" : "") + qty(l.qty) + " " + item(l.item).unit,
          money(l.value),
          "<code>" + esc(l.source) + "</code>",
        ]),
    ) +
    "</section>"
  );
}
function recipes() {
  return S.boms
    .map(
      (b) =>
        '<section class="card"><h2>' +
        esc(item(b.product).name) +
        '</h2><p class="muted">Expected yield ' +
        qty(b.yield) +
        " packets per batch · variance tolerance " +
        b.tolerance +
        "%</p>" +
        table(
          ["Material", "Quantity per batch", "Unit"],
          b.lines.map((l) => [
            esc(item(l.item).name),
            qty(l.qty),
            item(l.item).unit,
          ]),
        ) +
        "</section>",
    )
    .join("");
}
const reportNames = [
  "Credit notes",
  "Sales register",
  "Customer sales",
  "Product sales",
  "GST summary",
  "Purchase register",
  "Stock summary",
  "Stock ledger",
  "Production variance",
  "Collections",
  "Outstanding ageing",
];
const inRange = (x) => x.date.slice(0, 10) >= from && x.date.slice(0, 10) <= to;
function reportData() {
  const invoices = S.invoices.filter(inRange),
    credits = S.credits.filter(inRange),
    invAll = S.invoices.filter(
      (i) =>
        i.date.slice(0, 10) <= to &&
        (!i.cancelledAt || i.cancelledAt.slice(0, 10) > to),
    );
  let heads, rows;
  if (report === "Credit notes") {
    heads = [
      "Date",
      "Credit note",
      "Invoice",
      "Customer",
      "Reason",
      "Total INR",
    ];
    rows = credits.map((c) => [
      c.date.slice(0, 10),
      c.number,
      S.invoices.find((i) => i.id === c.invoice)?.number,
      customer(c.customer),
      c.reason,
      (c.total / 100).toFixed(2),
    ]);
  }
  if (report === "Sales register") {
    heads = [
      "Date",
      "Invoice",
      "Customer",
      "Taxable INR",
      "CGST INR",
      "SGST INR",
      "IGST INR",
      "Total INR",
    ];
    rows = invoices.map((i) => [
      i.date.slice(0, 10),
      i.number,
      customer(i.customer),
      ...["taxable", "cgst", "sgst", "igst", "total"].map((k) =>
        (i[k] / 100).toFixed(2),
      ),
    ]);
  }
  if (report === "Customer sales") {
    heads = ["Customer", "Taxable INR", "Total INR"];
    rows = S.customers.map((c) => [
      c.name,
      ...["taxable", "total"].map((k) =>
        (
          invoices
            .filter((i) => i.customer === c.id)
            .reduce((a, i) => a + i[k], 0) / 100
        ).toFixed(2),
      ),
    ]);
  }
  if (report === "Product sales") {
    heads = ["Product", "Packets", "Taxable INR"];
    rows = S.items
      .filter((i) => i.kind === "finished")
      .map((p) => {
        const ls = invoices
          .flatMap((i) => i.lines)
          .filter((l) => l.item === p.id);
        return [
          p.name,
          ls.reduce((a, l) => a + l.qty, 0) / 1000,
          (
            ls.reduce((a, l) => a + Math.round((l.qty * l.price) / 1000), 0) /
            100
          ).toFixed(2),
        ];
      });
  }
  if (report === "GST summary") {
    heads = ["Supply type", "Taxable INR", "CGST INR", "SGST INR", "IGST INR"];
    rows = ["Intra-state", "Inter-state"].map((label, idx) => {
      const list = invoices.filter((i) => (idx ? i.igst > 0 : i.igst === 0));
      return [
        label,
        ...["taxable", "cgst", "sgst", "igst"].map((k) =>
          (
            (list.reduce((a, i) => a + i[k], 0) -
              credits
                .filter((c) => (idx ? c.igst > 0 : c.igst === 0))
                .reduce((a, c) => a + c[k], 0)) /
            100
          ).toFixed(2),
        ),
      ];
    });
  }
  if (report === "Purchase register") {
    heads = [
      "Date",
      "Source",
      "Supplier",
      "Material",
      "Quantity",
      "Unit",
      "Rate INR",
      "Amount INR",
    ];
    rows = S.purchases
      .filter(inRange)
      .map((p) => [
        p.date.slice(0, 10),
        p.id,
        S.suppliers.find((x) => x.id === p.supplier)?.name,
        item(p.item).name,
        p.qty / 1000,
        item(p.item).unit,
        (p.rate / 100).toFixed(2),
        (p.amount / 100).toFixed(2),
      ]);
  }
  if (report === "Stock summary") {
    heads = ["Material", "Unit", "Opening", "Receipts", "Issues", "Closing"];
    rows = S.items.map((i) => {
      const l = S.ledger.filter((l) => l.item === i.id),
        opening = l
          .filter(
            (x) =>
              x.date.slice(0, 10) < from ||
              (x.source === "OPENING" && x.date.slice(0, 10) <= to),
          )
          .reduce((a, x) => a + x.qty, 0),
        within = l.filter((x) => inRange(x) && x.source !== "OPENING"),
        receipt = within
          .filter((x) => x.qty > 0)
          .reduce((a, x) => a + x.qty, 0),
        issue = -within.filter((x) => x.qty < 0).reduce((a, x) => a + x.qty, 0);
      return [
        i.name,
        i.unit,
        opening / 1000,
        receipt / 1000,
        issue / 1000,
        (opening + receipt - issue) / 1000,
      ];
    });
  }
  if (report === "Stock ledger") {
    heads = ["Date", "Material", "Quantity", "Unit", "Value INR", "Source"];
    rows = S.ledger
      .filter(inRange)
      .map((l) => [
        l.date.slice(0, 10),
        item(l.item).name,
        l.qty / 1000,
        item(l.item).unit,
        (l.value / 100).toFixed(2),
        l.source,
      ]);
  }
  if (report === "Production variance") {
    heads = [
      "Date",
      "Batch",
      "Product",
      "Material / yield",
      "Planned",
      "Actual",
      "Variance %",
      "Damaged pouches",
      "Cost INR",
      "Cost per packet INR",
    ];
    rows = S.runs
      .filter(inRange)
      .flatMap((r) => [
        [
          r.date.slice(0, 10),
          r.batch,
          item(r.product).name,
          "Good output",
          r.expected / 1000,
          r.output / 1000,
          r.variance.toFixed(2),
          r.damaged / 1000,
          (r.cost / 100).toFixed(2),
          (r.costPerPacket / 100).toFixed(2),
        ],
        ...r.lines.map((l) => [
          r.date.slice(0, 10),
          r.batch,
          item(r.product).name,
          item(l.item).name,
          l.planned / 1000,
          l.actual / 1000,
          l.variance.toFixed(2),
          "",
          (l.amount / 100).toFixed(2),
          "",
        ]),
      ]);
  }
  if (report === "Collections") {
    heads = ["Date", "Customer", "Invoice", "Reference", "Amount INR"];
    rows = S.payments
      .filter(inRange)
      .map((p) => [
        p.date.slice(0, 10),
        customer(p.customer),
        S.invoices.find((i) => i.id === p.invoice)?.number,
        p.reference,
        (p.amount / 100).toFixed(2),
      ]);
  }
  if (report === "Outstanding ageing") {
    heads = ["Customer", "Invoice", "Age days", "Bucket", "Outstanding INR"];
    rows = invAll
      .map((i) => {
        const age = Math.floor(
            (new Date(to + "T23:59:59Z") - new Date(i.date)) / 86400000,
          ),
          amount =
            i.total -
            S.payments
              .filter((p) => p.invoice === i.id && p.date.slice(0, 10) <= to)
              .reduce((a, p) => a + p.amount, 0);
        return [
          customer(i.customer),
          i.number,
          age,
          age <= 30
            ? "0-30"
            : age <= 60
              ? "31-60"
              : age <= 90
                ? "61-90"
                : "90+",
          (amount / 100).toFixed(2),
        ];
      })
      .filter((r) => Number(r[4]) > 0);
  }
  return { heads, rows };
}
function reports() {
  const d = reportData();
  return (
    '<div class="card"><div class="row"><div><label>Report</label><select id="report">' +
    reportNames
      .map(
        (r) =>
          "<option " + (report === r ? "selected" : "") + ">" + r + "</option>",
      )
      .join("") +
    "</select></div><div>" +
    field("From", "from", from, "date") +
    "</div><div>" +
    field("Through", "to", to, "date") +
    '</div></div><div class="actions"><button id="csv">Download CSV</button><button class="secondary" id="reportpdf">Download PDF</button></div><p class="muted">INR amounts. Outstanding is as of the end date; ageing starts at invoice date. Sales registers retain issued invoices. Credit notes are listed separately and deducted in GST by credit-note date. GST is an outward-supplies working summary for accountant review.</p></div><div class="card"><h2>' +
    report +
    "</h2>" +
    table(
      d.heads,
      d.rows.map((r) => r.map(esc)),
    ) +
    "</div>"
  );
}
function masters() {
  return (
    '<div class="grid"><section class="card"><h2>Add customer</h2><form data-master="customer">' +
    field("Name", "name", "", "text") +
    field("State code (33 TN / 29 KA)", "state", "33", "text") +
    field("Address", "address", "", "text") +
    field("GSTIN (dummy)", "gstin", "", "text") +
    '<div class="actions"><button>Save customer</button></div></form></section><section class="card"><h2>Add supplier</h2><form data-master="supplier">' +
    field("Name", "name", "", "text") +
    '<div class="actions"><button>Save supplier</button></div></form><h3>Existing suppliers</h3>' +
    S.suppliers.map((x) => "<p>" + esc(x.name) + "</p>").join("") +
    '</section><section class="card"><h2>Add inventory item</h2><form data-master="item">' +
    field("Name / pack size", "name", "", "text") +
    select("Category", "kind", [
      { id: "raw", name: "Raw material" },
      { id: "packaging", name: "Packaging" },
      { id: "finished", name: "Finished product" },
    ]) +
    select("Base unit", "unit", [
      { id: "kg", name: "kg" },
      { id: "L", name: "L" },
      { id: "piece", name: "piece" },
      { id: "packet", name: "packet" },
    ]) +
    field(
      "Selling price ₹ (finished products)",
      "price",
      50,
      "number",
      'min="0" step="0.01"',
    ) +
    field("HSN", "hsn", "210690", "text") +
    field("GST %", "gst", 5, "number", 'min="0" max="28" step="0.01"') +
    '<div class="actions"><button>Save item</button></div></form></section><section class="card"><h2>Create / revise recipe</h2><form data-master="bom"><input type="hidden" name="name" value="Recipe">' +
    select(
      "Product",
      "product",
      S.items.filter((i) => i.kind === "finished"),
    ) +
    field("Expected packets per batch", "yield", 200, "number", 'min="1"') +
    '<p class="muted">Enter quantities in each material’s base unit. Leave zero to exclude it. New runs use this recipe; posted runs retain their original plan.</p>' +
    S.items
      .filter((i) => i.kind !== "finished")
      .map((i) =>
        field(
          i.name + " (" + i.unit + ")",
          "bom_" + i.id,
          0,
          "number",
          'min="0" step="0.001"',
        ),
      )
      .join("") +
    '<div class="actions"><button>Save recipe</button></div></form></section></div>'
  );
}
function audit() {
  return (
    '<section class="card"><h2>Append-only transaction history</h2>' +
    table(
      ["Time", "User", "Action", "Source / inputs"],
      S.audit
        .slice()
        .reverse()
        .map((a) => [
          esc(a.date),
          esc(a.actor),
          badge(a.action),
          "<details><summary>" +
            esc(a.resultId) +
            "</summary><pre>" +
            esc(
              JSON.stringify({ input: a.input, previous: a.previous }, null, 2),
            ) +
            "</pre></details>",
        ]),
    ) +
    "</section>"
  );
}
function queue() {
  try {
    return JSON.parse(localStorage.getItem("snackledger-queue") || "[]");
  } catch {
    return [];
  }
}
async function sync() {
  if (!navigator.onLine || !user) return;
  for (const q of queue().filter((q) => q.user === user)) {
    try {
      await api("action", { action: "order", payload: q.payload, key: q.key });
      localStorage.setItem(
        "snackledger-queue",
        JSON.stringify(queue().filter((x) => x.key !== q.key)),
      );
    } catch (e) {
      toast("Offline order still pending: " + e.message, true);
      break;
    }
  }
  await refresh();
}
function ask(title, fields) {
  return new Promise(resolve=>{
    const dialog=document.createElement('dialog');
    dialog.innerHTML='<form><h2>'+esc(title)+'</h2>'+fields+'<div class="actions"><button type="submit">Save</button><button type="button" class="secondary">Cancel</button></div></form>';
    document.body.append(dialog);
    const finish=result=>{dialog.close();dialog.remove();resolve(result)};
    dialog.querySelector('form').onsubmit=e=>{e.preventDefault();finish(Object.fromEntries(new FormData(e.target)))};
    dialog.querySelector('button[type=button]').onclick=()=>finish(null);
    dialog.oncancel=e=>{e.preventDefault();finish(null)};
    dialog.showModal();
  });
}
function bind() {
  document.querySelectorAll("[data-tab]").forEach(
    (b) =>
      (b.onclick = () => {
        tab = b.dataset.tab;
        render();
      }),
  );
  document.querySelectorAll("[data-logout]").forEach(
    (b) =>
      (b.onclick = async () => {
        await api("logout", {});
        user = null;
        login();
      }),
  );
  document.querySelectorAll("[data-command]").forEach(
    (b) =>
      (b.onclick = async () => {
        b.disabled = true;
        try {
          await action(b.dataset.command, { id: b.dataset.id });
        } catch {
          b.disabled = false;
        }
      }),
  );
  const form = (id, fn) => {
    const el = document.getElementById(id);
    if (el)
      el.onsubmit = async (e) => {
        e.preventDefault();
        const b = el.querySelector("button");
        b.disabled = true;
        try {
          await fn(Object.fromEntries(new FormData(el)));
        } catch (e) {
          toast(e.message, true);
        } finally {
          b.disabled = false;
        }
      };
  };
  form("order", async (p) => {
    const payload = {
        customer: p.customer,
        lines: [{ item: p.item, quantity: p.quantity, unit: p.unit }],
      },
      key = crypto.randomUUID();
    // Save before sending. If the response is lost, reconnect retries the same key.
    localStorage.setItem("snackledger-queue", JSON.stringify([...queue(), {user,payload,key}]));
    if (!navigator.onLine) {
      render();
      toast("Order saved offline on this device");
    } else {
      try {
        await api("action", {action:"order",payload,key});
        localStorage.setItem("snackledger-queue",JSON.stringify(queue().filter(q=>q.key!==key)));
        await refresh();
        toast("Order submitted successfully");
      } catch(e) {
        if(e.status===400||e.status===403) {
          localStorage.setItem("snackledger-queue",JSON.stringify(queue().filter(q=>q.key!==key)));
          throw e;
        }
        render();
        toast("Connection interrupted. Order saved; reconnect or reload to retry safely.",true);
      }
    }
  });
  form("purchase", (p) =>
    action("purchase", { ...p, rate: Math.round(Number(p.rate) * 100) }),
  );
  form("production", (p) => {
    const b = S.boms.find((b) => b.product === p.product);
    return action("production", {
      ...p,
      batches: Number(p.batches),
      output: Number(p.output),
      damaged: Number(p.damaged),
      labour: Math.round(Number(p.labour) * 100),
      power: Math.round(Number(p.power) * 100),
      actual: Object.fromEntries(
        b.lines.map((l) => [l.item, p["actual_" + l.item]]),
      ),
    });
  });
  const product = document.querySelector("#production [name=product]");
  if (product)
    product.onchange = () =>
      (document.querySelector("#actuals").innerHTML = actualFields(
        S.boms.find((b) => b.product === product.value),
      ));
  document.querySelectorAll("[data-master]").forEach(
    (f) =>
      (f.onsubmit = async (e) => {
        e.preventDefault();
        const p = Object.fromEntries(new FormData(f));
        p.type = f.dataset.master;
        if (p.type === "item") {
          p.price = Math.round(Number(p.price) * 100);
          p.gst = Math.round(Number(p.gst) * 100);
        }
        if (p.type === "bom") {
          p.yield = Number(p.yield);
          p.lines = S.items
            .filter((i) => Number(p["bom_" + i.id]) > 0)
            .map((i) => ({ item: i.id, quantity: p["bom_" + i.id] }));
        }
        try {
          await action("master", p);
        } catch {}
      }),
  );
  document.querySelectorAll("[data-edit]").forEach(
    (b) =>
      (b.onclick = async () => {
        const o = S.orders.find((x) => x.id === b.dataset.edit);
        const p=await ask('Revise order',field('Packet quantity','quantity',o.lines[0].qty/1000,'number','min="1"')+field('Price per packet before tax (₹)','price',o.lines[0].price/100,'number','min="0.01" step="0.01"'));
        if (!p) return;
        try {
          await action("editOrder", {
            id: o.id,
            quantity: Number(p.quantity),
            price: Math.round(Number(p.price) * 100),
          });
        } catch {}
      }),
  );
  document.querySelectorAll("[data-pay]").forEach(
    (b) =>
      (b.onclick = async () => {
        const i = S.invoices.find((x) => x.id === b.dataset.pay);
        const p=await ask('Record payment', '<p>Outstanding '+money(balance(i))+'</p>'+field('Amount received (₹)','amount',Math.min(4000,balance(i)/100),'number','min="0.01" step="0.01"')+field('Payment reference','reference','Bank / cash receipt','text'));
        if (!p) return;
        try {
          await action("payment", {
            invoice: i.id,
            amount: Math.round(Number(p.amount) * 100),
            reference: p.reference,
          });
        } catch {}
      }),
  );
  document.querySelectorAll("[data-cancel]").forEach(
    (b) =>
      (b.onclick = async () => {
        const p=await ask('Cancel with a credit note',field('Reason','reason','','text'));
        if (!p) return;
        try {
          await action("cancel", { id: b.dataset.cancel, reason:p.reason });
        } catch {}
      }),
  );
  document.querySelectorAll("[data-overhead]").forEach(
    (b) =>
      (b.onclick = async () => {
        const p=await ask('Revise run overheads',field('Total labour (₹)','labour',1200,'number','min="0" step="0.01"')+field('Total gas and power (₹)','power',600,'number','min="0" step="0.01"'));
        if (!p) return;
        try {
          await action("overhead", {
            id: b.dataset.overhead,
            labour: Math.round(Number(p.labour) * 100),
            power: Math.round(Number(p.power) * 100),
          });
        } catch {}
      }),
  );
  document.querySelectorAll("[data-share]").forEach(
    (b) =>
      (b.onclick = () => {
        const i = S.invoices.find((i) => i.id === b.dataset.share);
        const text =
          "Cauvery Snacks invoice " +
          i.number +
          " for " +
          customer(i.customer) +
          ": " +
          money(i.total) +
          ". Please find the tax invoice PDF attached separately.";
        window.open(
          "https://wa.me/?text=" + encodeURIComponent(text),
          "_blank",
          "noopener,noreferrer",
        );
      }),
  );
  document
    .querySelectorAll("[data-invoice]")
    .forEach(
      (b) =>
        (b.onclick = () =>
          invoicePDF(S.invoices.find((i) => i.id === b.dataset.invoice))),
    );
  if (document.querySelector("#report")) {
    document.querySelector("#report").onchange = (e) => {
      report = e.target.value;
      render();
    };
    for (const n of ["from", "to"])
      document.querySelector("[name=" + n + "]").onchange = (e) => {
        if (n === "from") from = e.target.value;
        else to = e.target.value;
        render();
      };
    document.querySelector("#csv").onclick = () => {
      const d = reportData();
      download(
        report + ".csv",
        "\ufeff" +
          [d.heads, ...d.rows]
            .map((r) =>
              r
                .map(
                  (x) =>
                    '"' +
                    String(x ?? "")
                      .replace(/^[=+@-]/, "'$&")
                      .replace(/"/g, '""') +
                    '"',
                )
                .join(","),
            )
            .join("\r\n"),
        "text/csv;charset=utf-8",
      );
    };
    document.querySelector("#reportpdf").onclick = () => {
      const d = reportData();
      pdf(report, [
        from + " to " + to,
        "All monetary values in INR.",
        "",
        ...d.rows.flatMap((r) => [
          ...r.map((v, i) => d.heads[i] + ": " + v),
          "",
        ]),
      ]);
    };
  }
}
function download(name, data, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
// Small dependency-free text PDF writer. ASCII text keeps standard Helvetica portable.
function pdf(title, lines) {
  const clean = (x) =>
    String(x)
      .replace(/₹/g, "INR ")
      .replace(/[^\x20-\x7E]/g, " ")
      .replace(/[\\()]/g, "\\$&");
  const wrapped = lines.flatMap((x) => String(x).match(/.{1,95}/g) || [""]);
  const pages = [];
  for (let i = 0; i < Math.max(1, wrapped.length); i += 44)
    pages.push(wrapped.slice(i, i + 44));
  const objects = [
    "",
    "<< /Type /Catalog /Pages 2 0 R >>",
    "",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  const ids = [];
  pages.forEach((lines, i) => {
    const pageId = objects.length;
    ids.push(pageId);
    const stream =
      "BT /F1 16 Tf 45 795 Td (" +
      clean(title) +
      ") Tj /F1 10 Tf 0 -25 Td (" +
      clean("Cauvery Snacks | " + (i + 1) + " / " + pages.length) +
      ") Tj " +
      lines.map((l) => "0 -16 Td (" + clean(l) + ") Tj").join(" ") +
      " ET";
    objects.push(
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents " +
        (pageId + 1) +
        " 0 R >>",
      "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
    );
  });
  objects[2] =
    "<< /Type /Pages /Count " +
    pages.length +
    " /Kids [" +
    ids.map((i) => i + " 0 R").join(" ") +
    "] >>";
  let out = "%PDF-1.4\n",
    offsets = [0];
  for (let i = 1; i < objects.length; i++) {
    offsets[i] = out.length;
    out += i + " 0 obj\n" + objects[i] + "\nendobj\n";
  }
  const start = out.length;
  out +=
    "xref\n0 " +
    objects.length +
    "\n0000000000 65535 f \n" +
    offsets
      .slice(1)
      .map((o) => String(o).padStart(10, "0") + " 00000 n \n")
      .join("") +
    "trailer\n<< /Size " +
    objects.length +
    " /Root 1 0 R >>\nstartxref\n" +
    start +
    "\n%%EOF";
  download(title.replace(/[^a-z0-9-]/gi, "_") + ".pdf", out, "application/pdf");
}
function invoicePDF(i) {
  const c = i.customerSnapshot;
  pdf("Tax invoice " + i.number, [
    "DEMONSTRATION ONLY - dummy GST registrations",
    "Supplier: Cauvery Snacks, 12 Factory Road, Tiruchirappalli, Tamil Nadu 620001",
    "Supplier GSTIN: 33AAACC1234A1Z5 | State: 33",
    "Invoice: " +
      i.number +
      " | Date: " +
      date(i.date) +
      (i.cancelled ? " | CANCELLED" : ""),
    "Bill / ship to: " + c.name,
    c.address,
    "Recipient GSTIN: " +
      (c.gstin || "Unregistered") +
      " | Place of supply: " +
      c.state,
    "Reverse charge: No | Currency: INR",
    "",
    ...i.lines.map(
      (l) =>
        item(l.item).name +
        " | HSN " +
        item(l.item).hsn +
        " | " +
        qty(l.qty) +
        " packets x INR " +
        (l.price / 100).toFixed(2) +
        " | GST " +
        item(l.item).gst / 100 +
        "%",
    ),
    "",
    "Taxable amount: INR " + (i.taxable / 100).toFixed(2),
    "CGST: INR " + (i.cgst / 100).toFixed(2),
    "SGST: INR " + (i.sgst / 100).toFixed(2),
    "IGST: INR " + (i.igst / 100).toFixed(2),
    "TOTAL: INR " + (i.total / 100).toFixed(2),
    "",
    "Amount payable in Indian rupees as shown above.",
    "For Cauvery Snacks - Authorized signatory",
    "Computer-generated prototype invoice.",
  ]);
}
window.addEventListener("online", () => {
  document.querySelector("#offline").hidden = true;
  sync();
});
window.addEventListener(
  "offline",
  () => (document.querySelector("#offline").hidden = false),
);
document.querySelector("#offline").hidden = navigator.onLine;
refresh().then(sync).catch(login);
