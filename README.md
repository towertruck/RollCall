# Site Attendance & Payroll System (RollCall Backend)

Cloudflare Worker backend powering the QR-based site attendance system.

## What it does
- Supervisors scan a daily QR; labourers confirm with their phone number.
- Attendance data is stored in the Worker backend.
- The local Excel workbook pulls live data via Power Query (Excel link).

## Tech stack
- Cloudflare Workers (Wrangler)
- Node.js

## Branches
- `main`        → live / stable version
- `development` → current upgrade work

## Run locally
```bash
npm install
npx wrangler dev

