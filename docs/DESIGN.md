# Design note — SnackLedger

## Model and persistence

The prototype has one factory. SQLite locally and Cloudflare D1 in hosting store a `factory(id=1, version, data)` aggregate and an independent `sessions(token, username, expires)` table. `data` is a validated JSON document containing the entities below. SQL `stock_ledger` and `audit_trail` views expose JSON entries for inspection. This intentionally avoids a distributed transaction across stock, orders and audit tables at small scale; future growth requires normalized tables and indexed reads.

```mermaid
erDiagram
  CUSTOMER ||--o{ ORDER : places
  ORDER ||--|{ ORDER_LINE : contains
  ITEM ||--o{ ORDER_LINE : sold_as
  ORDER ||--o| INVOICE : billed_as
  INVOICE ||--o{ PAYMENT : collected_by
  INVOICE ||--o| CREDIT_NOTE : cancelled_by
  SUPPLIER ||--o{ PURCHASE : supplies
  ITEM ||--o{ PURCHASE : received
  ITEM ||--o| BOM : recipe_for
  BOM ||--|{ BOM_LINE : requires
  ITEM ||--o{ BOM_LINE : ingredient
  BOM ||--o{ PRODUCTION_RUN : snapshots_plan
  PRODUCTION_RUN ||--|{ CONSUMPTION : records
  ITEM ||--o{ STOCK_MOVEMENT : has
  AUDIT_EVENT }o--|| USER_ROLE : performed_by
```

Each source document has a UUID and timestamp. Every movement stores item, signed milliunit quantity, signed integer-paisa value and source UUID; opening movements use `OPENING`. Production runs snapshot expected usage, actual usage, expected/output yield and issued costs. Invoices snapshot lines and customer details. Posted quantities cannot be silently changed.

## Transaction and stock invariants

For each command the server authenticates a session, loads the current aggregate, validates the actor's role and all business rules, and mutates a private copy. A single `UPDATE ... WHERE version = previousVersion` persists the entire new aggregate and increments the version. If another request won the race, the server reloads and revalidates; at most five attempts are made. Exceptions discard the private copy. Therefore partial ingredient consumption, duplicate dispatch and lost updates are prevented. Request keys are stored atomically with changes, allowing offline retry without double-posting. Test cases exercise these properties using SQLite.

`closing = sum(all signed ledger quantities)`. Purchases add stock. Production issues each actual material quantity and receives only good output, in the same update. Dispatch issues the invoiced quantity. Approval is an availability check, not a reservation; dispatch always checks again. No direct stock-balance overwrite endpoint exists. All mutations append an actor/timestamp/input audit event; revisions also retain the prior document.

Base quantities are integer thousandths of kg, litre, piece or packet. Conversion accepts grams/millilitres and cartons of 20 packets and rejects incompatible dimensions. Money is stored in integer paisa. Integer division rounds half-up at the transaction line; limits keep intermediate products in JavaScript's exact-integer range. Percentages are display-only ratios and never used to accumulate money.

## Production variance and costing

For `b` batches: `planned material = BOM quantity × b`, `expected packets = standard yield × b`. Consumption variance is `(actual - planned) / planned × 100`; yield variance is `(good - expected) / expected × 100`. An absolute variance greater than 3% is flagged. Pouch consumption equals good packets plus damaged pouches in the benchmark; actual cartons are independent because the final carton need not be full.

Materials use perpetual weighted average: issued value is `round(issue quantity × inventory value / quantity on hand)`. Each receipt adds actual purchase value. The benchmark flour pool is ₹6,900 over 160 kg; issuing 40 kg costs ₹1,725. Total material/packaging ₹4,055 plus direct batch overhead ₹1,800 gives ₹5,855 / 188 = ₹31.14 per good packet. Waste is absorbed by good output. Overheads entered at posting join finished-stock value; subsequent revisions affect run costing only, with an audit trail, and do not reopen dispatch valuation. Opening finished stock has zero cost because none was supplied.

## Sales, reports and boundaries

Tamil Nadu supply splits the exercise's GST 5% into CGST/SGST; other states use IGST. Numbering uses April–March FY plus an increasing sequence. Payments cannot exceed outstanding. Cancellation retains the original invoice and creates a credit note; dispatched or paid invoices require a future returns/refunds workflow and are blocked from cancellation.

Date-filtered registers derive from source documents; stock reports derive from ledger movements. The ledger source IDs provide the route back to purchases, runs and invoices. Salesmen receive only their own orders/invoices; auditors and owners have no mutation permission. Sessions are eight-hour HttpOnly/SameSite cookies, Secure on HTTPS. Shared public demo passwords, the compact aggregate schema, English-only PDF rendering, no WIP/FEFO, no ITC and no general ledger are explicit prototype boundaries.
