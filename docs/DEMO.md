# Demo recording plan — under eight minutes

Use a fresh database, a desktop browser and a phone (or the browser's mobile viewport at 390 × 844). Record the application, not this script. Use only dummy data. All accounts use `SnackDemo2026!`. Keep the final recording at roughly 7:30. Upload it as an unlisted YouTube video or a viewable Drive file and add the link to README before submission.

| Time | Role and action | What to show / say |
|---|---|---|
| 0:00–0:35 | Admin: overview, inventory, recipes | Exact opening balances, 200-packet recipe and 3% tolerance. Stock is derived from ledger, not editable totals. |
| 0:35–1:05 | Production: Purchases | Receive 60 kg flour at ₹45. Show purchase source and 160 kg flour. |
| 1:05–2:20 | Production: Production | One batch; 40 flour, 10.5 oil, 1.2 spice, 194 pouches, 9 cartons; output 188; damaged 6; overhead zero. Post. Show −6% yield, +5% oil, and material costs. |
| 2:20–2:45 | Production: Inventory | Show flour 120, oil 19.5, pouches 306 and finished 238. Explain 188 + 6 pouches consumed. |
| 2:45–3:25 | Salesman A on mobile: Orders | Select Retailer A, 150 packets, submit. Show submitted status and limited navigation. |
| 3:25–4:20 | Admin on desktop: Orders | Approve, invoice, download PDF. Show ₹7,500 + ₹187.50 + ₹187.50 = ₹7,875. Dispatch; inventory becomes 88. |
| 4:20–5:00 | Salesman B on mobile, then Admin | Submit 120 for Distributor B. Admin sees shortage 32; click Approve to show rejection. Explain Karnataka uses IGST after replenishment. |
| 5:00–5:25 | Admin: Orders | Record ₹4,000 payment on Retailer A's invoice. |
| 5:25–6:05 | Production: Production | Revise overheads: labour 1,200; gas/power 600. Show ₹5,855 batch cost and ₹31.14/packet. Explain ₹43.125 weighted-average flour rate and overhead per good output. |
| 6:05–7:10 | Auditor: Reports | Current month: sales, GST, purchases, stock summary/ledger, production variance, collections and outstanding ageing. Download CSV/PDF. Show ₹3,875 outstanding and read-only role. |
| 7:10–7:30 | Audit trail and repository | Show actor/time/source traceability and tests. Mention known boundaries and the local run command. |

Optional offline demonstration: keep Salesman A's Orders page open, disconnect network, submit an invented separate order, reconnect and confirm it syncs once. Do this on a second fresh database after the mandatory scenario, so it does not change the benchmark's figures.

## Interview preparation

Be ready to explain `movement()`, `execute()`, `totals()` and the version-checked update in `api.mjs`. Practice adding a Murukku 500 g product in Masters, then its recipe using shared raw items. Explain that packet size lives in the product name/master and recipe quantities; the conversion and costing code do not hard-code 200 g. Be candid about the JSON aggregate, shared demo passwords, late-overhead inventory valuation and missing FEFO/returns.
