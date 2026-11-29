# Deployment and verification

The application is deployed at:

https://snackledger-order-audit-2026.amusingclock4.chatgpt.site

On 28 November 2026, Sites reported a successful deployment. The live `/health`, demo administrator login and D1 database read were independently verified. The database starts with the exact benchmark master data and no posted business transactions.

The current Sites audience is owner-only. External reviewers cannot open it until the owner changes the audience to public or grants them access. The local run command remains available to every reviewer: `npm start` with Node 24+, or `docker compose up --build`.

Use the credentials in README. Public access, if enabled, still presents the application's demo role login. Do not use real business or personal information.

The source has a multi-commit Git history. The public submission repository is https://github.com/shuvetajovia/NIT-Intern. The authenticated push of `main` succeeded on 28 November 2026.

Automated verification covers benchmark arithmetic, unit conversion, role permissions, rollback, duplicate dispatch, overpayment, cancellation, concurrent writes and idempotency. A generated invoice PDF was rendered and visually checked. The benchmark was also exercised through the browser: purchase, production, a 390-pixel mobile salesman order, approval, invoice PDF download, dispatch, shortage rejection, payment, overhead revision and month-end reports. The UI showed 88 packets, INR 3,875 outstanding and INR 31.14 per packet. Final desktop layout verification is included in the final check. The mandatory recorded and uploaded demo video is still outstanding.
