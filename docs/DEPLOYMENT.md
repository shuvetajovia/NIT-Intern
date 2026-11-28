# Deployment and verification

The application is deployed at:

https://snackledger-order-audit-2026.amusingclock4.chatgpt.site

On 28 November 2026, Sites reported a successful deployment. The live `/health`, demo administrator login and D1 database read were independently verified. The database starts with the exact benchmark master data and no posted business transactions.

The current Sites audience is owner-only. External reviewers cannot open it until the owner changes the audience to public or grants them access. The local run command remains available to every reviewer: `npm start` with Node 24+, or `docker compose up --build`.

Use the credentials in README. Public access, if enabled, still presents the application's demo role login. Do not use real business or personal information.

The source has a multi-commit Git history. The target public submission repository is https://github.com/shuvetajovia/NIT-Intern. GitHub publication is complete only after a successful authenticated push.

Automated verification covers benchmark arithmetic, unit conversion, role permissions, rollback, duplicate dispatch, overpayment, cancellation, concurrent writes and idempotency. A generated invoice PDF was rendered and visually checked. Full desktop/mobile browser QA and the mandatory recorded video remain separate from these automated checks.
