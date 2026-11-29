# SnackLedger — Order to Audit

[Public source repository](https://github.com/shuvetajovia/NIT-Intern) · [Hosted demo](https://snackledger-order-audit-2026.amusingclock4.chatgpt.site)

The hosted demo currently has owner-only Sites access. Use the local run command below until public access is enabled.

A working prototype for the Centre for Digital Infrastructure, NIT Tiruchirappalli internship problem. It connects the production and sales loops through a source-linked stock ledger.

## Run it

Requires **Node.js 24+**. There are no npm dependencies or install steps.

```sh
npm start
```

Open http://localhost:3000. SQLite is created and the exact benchmark master data is seeded automatically on the first authenticated request. Alternatively, `docker compose up --build` runs the app with a persistent volume. Docker configuration is provided but was not executed in the authoring environment.

```sh
npm test
npm run build
```

Tests run the exact benchmark, unit conversion, stock rollback, permission checks, credit notes, overselling prevention, HTTP sessions, concurrent updates and idempotent requests. The build produces a self-contained Cloudflare Worker, with D1 migrations in `drizzle/`.

## Demo access

All demo accounts use password **`SnackDemo2026!`**.

| Username | Role |
|---|---|
| `salesmanA`, `salesmanB` | Own orders and customer-wise sales |
| `admin` | Orders, approvals, invoices, dispatch, receipts and masters |
| `production` | Purchases, production, recipes and stock |
| `auditor` | Read-only reports, stock, production and audit history |
| `owner` | Read-only factory overview and reports |

This is a shared dummy-data demonstration. The API enforces permissions and salesman ownership; changing a browser control does not grant access. Publicly documented demo credentials are intentional, not production authentication. Set `DEMO_PASSWORD` in the server environment to override the password for all accounts. Never put real factory data into this demo.

## Stack and rationale

Plain JavaScript modules run the same business logic on Node/SQLite locally and Cloudflare Workers/D1 when hosted. A responsive dependency-free HTML interface keeps the field-sales payload small and makes the project straightforward to explain and modify live. SQLite transactions plus optimistic version checks atomically persist the factory aggregate, ledger and audit history without requiring an external accounting service.

## Benchmark walkthrough and numbers

Start with a **fresh database**. See [the seven-minute demo script](docs/DEMO.md) for the exact UI sequence. The automated equivalent is `test/benchmark.test.mjs`.

1. Production: purchase 60 kg flour at ₹45/kg from Cauvery Ingredients.
2. Production: post one Murukku 200 g run, 40 kg flour, 10.5 L oil, 1.2 kg spice, 194 pouches, 9 cartons, 188 good packets and 6 damaged pouches. Initially leave overheads at zero.
3. Salesman A: submit Retailer A's order for 150 packets.
4. Admin: approve, raise invoice, download PDF and dispatch.
5. Salesman B: submit Distributor B's order for 120 packets. Admin sees a 32-packet shortage and approval is blocked.
6. Admin: record ₹4,000 payment against Retailer A's invoice.
7. Production: revise the run's overheads to ₹1,200 labour and ₹600 gas/power.
8. Auditor: export the current month's registers, stock, GST, production and receivables.

| Check | Result |
|---|---:|
| Flour closing | 120 kg |
| Oil closing | 19.5 L |
| Spice closing | 3.8 kg |
| Pouches closing | 306 pieces |
| Cartons closing | 21 pieces |
| Finished goods after production | 238 packets |
| Finished goods after dispatch | 88 packets |
| Yield variance | −6%, flagged |
| Oil usage variance | +5%, flagged |
| Retailer A taxable | ₹7,500 |
| CGST / SGST | ₹187.50 each |
| Invoice total | ₹7,875 |
| Payment / outstanding | ₹4,000 / ₹3,875 |
| Distributor B shortage | 32 packets |
| B's tax if stock is replenished and invoiced | ₹300 IGST |
| Actual material and packaging cost | ₹4,055 |
| Labour + gas / power | ₹1,800 |
| Final run cost | ₹5,855 |
| Cost / good packet | **₹31.14** (₹5,855 / 188, rounded) |
| Margin / packet before GST | ₹18.86 |

Flour uses perpetual weighted average: `(100 × 42 + 60 × 45) / 160 = ₹43.125/kg`. Issuing 40 kg costs ₹1,725. Oil costs ₹1,470, spice ₹240, pouches ₹485 and cartons ₹135. Damaged pouches are charged to the batch; the overhead rule assigns the entire run's direct labour and energy to its good output. Money is integer paisa, quantities integer thousandths of a base unit; divisions use integer rounding, not binary floating-point monetary accumulation.

## Delivered scope

**Must-have:** server-enforced roles; product/customer/material/BOM masters; mobile-friendly order entry; approval with stock checks; intra/interstate GST calculation and FY numbering; downloadable invoice PDF; atomic raw-to-finished production; planned/actual variance; source-linked stock ledger; sales/stock CSV exports.

**Should-have:** suppliers and purchases; collections and outstanding with ageing; weighted-average costing and revised overheads; outward GST summary; 3% variance alerts; owner dashboard; read-only auditor; eleven report views export CSV and PDF, including credit notes; audit history and cancellation via credit notes.

**Selected stretch:** orders captured while an already-open page is offline queue on that device and sync on reconnection under the same salesman; kg/g and L/ml conversions; cartons of 20 packets; batch and expiry recorded on production runs. These batch fields do not implement FEFO allocation.

## Design and important assumptions

See [DESIGN.md](docs/DESIGN.md) for the data model, transaction algorithm and valuation tradeoffs.

- The exercise's 5% GST is used; this is not a tax-filing system. GSTINs, addresses and suppliers are fictional. Purchase input GST/ITC and government API integrations are excluded.
- The BOM includes 51.2 kg of flour/oil/spices for nominal 40 kg packaged output. The supplied recipe is followed exactly. Moisture/frying loss is not inferred as a mass balance. The 12-packet yield shortfall is shown separately from 6 damaged pouches.
- Approval checks available stock without reserving it. Dispatch rechecks atomically, so two approved orders cannot oversell. An invoice may await replenishment.
- Opening finished stock has no supplied cost and is valued at zero. Material balances and benchmark production costing remain correct; full financial inventory valuation is outside this exercise.
- Late overhead revisions update the production cost report and preserve the prior values in the audit log. They do **not** retrospectively revalue already-dispatched stock or create a general-ledger COGS journal. Enter overheads before posting when inventory-value accounting matters.
- Posted production quantities and invoices cannot be edited or deleted. Only overheads can be revised with an audit trail. Unpaid, undispatched invoices can be cancelled with a credit note; post-dispatch returns/refunds are intentionally unsupported.
- Ageing is days since invoice, not overdue days (no credit terms specified). All transaction dates are server UTC; date filters use UTC calendar days. FY numbering follows April–March.
- CSVs open in Excel; formula-leading cells are escaped. PDFs use portable Helvetica and transliterate unsupported non-ASCII glyphs. The interface and data entry are English; Tamil and other non-ASCII customer names do not print faithfully in this compact PDF writer.
- One product per UI order, while the domain/API accept multiple unique product lines. The demo's edit action is designed for one-line UI orders.
- Offline capture needs the page already open; a service worker and cold-start offline login are not implemented. Do not sign out until pending orders sync. Retrying an acknowledged request with its original key is idempotent.
- Shared demo authentication lacks user administration, individual password hashes, login rate limiting, MFA and tenancy. These are deployment hardening work, not claims made by the prototype.
- The single-row document aggregate is deliberately small-factory scope. Application validation enforces references; read-only SQL views expose ledger/audit data. It is not a scalable normalized ERP database. All state is rewritten per transaction, so large datasets need table normalization and server-side pagination.

## Files and maintenance

| File | Purpose |
|---|---|
| `domain.mjs` | Seed, roles, stock, production, valuation, tax and transaction rules |
| `api.mjs` | Session cookies, authorization, idempotency and optimistic atomic persistence |
| `web/` | Readable HTML, CSS and JavaScript for views, forms, offline queue and exports |
| `page.mjs` | Loads frontend assets for local serving and the Worker build |
| `server.mjs` | Node HTTP server and SQLite adapter |
| `drizzle/` | D1/SQLite schema migration |
| `test/` | Independent benchmark and API tests |
| `scripts/seed.mjs` | Non-destructive seed for a fresh database |

To repeat the benchmark without deleting history, stop the local server and start with a new database path:

```sh
# Bash
DB_PATH=data/second-demo.sqlite npm start
# PowerShell
$env:DB_PATH='data/second-demo.sqlite'; npm start
```

Do not commit runtime databases or secrets. Back up the SQLite database using SQLite's backup mechanism (the live database uses WAL); hosted D1 backups are managed separately. `node scripts/seed.mjs data/fresh.sqlite` creates an explicit fresh seed and refuses to overwrite existing data.

## Submission status

Source, tests, setup, design note and a recording script are included and pushed to the public GitHub repository linked above. A recorded demo video must still be produced and uploaded to an unlisted YouTube/Drive URL; a script is not a substitute for that required deliverable. Verified hosting status is recorded in `docs/DEPLOYMENT.md`.

AI assistance was used to implement and test this prototype. Review the code and practice the walkthrough before submission: the task explicitly requires explaining and changing it live.
