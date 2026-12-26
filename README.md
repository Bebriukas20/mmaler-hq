# M.Maler HQ

Phone-only iPhone PWA for **M.Maler** (painting & workshop refinishing in Sogn, Norway), hosted statically on GitHub Pages at `https://bebriukas20.github.io/mmaler-hq/`.

Zero login wall, zero server dependencies, works offline.

## Features
- **Overview:** Paint-Studio segmented radial ring (Spendable Profit, Expenses, MVA 25%, Income Tax), 4-month Cashflow line chart, active 2-line job cards, and floating `+` quick-add sheet.
- **Jobs:** On-site & Workshop Refinishing pipelines with 1-tap next-step progression, persisted exact-minute shift timer (survives reload/close), manual hours logging, and internal effective `kr/h` vs `600 kr/h ex MVA` benchmark.
- **Calendar:** 7-day strip + monthly job schedule (English UI & month names).
- **Expenses:** Unified expenses list with Norwegian NS 4102 / Fiken Konto auto-mapping (`4000`–`7790`) & manual override, compressed local receipt photos in IndexedDB, and optional **Gemini 3.5 Flash Lite** receipt scanner (API key stored only in `localStorage` on the phone).
- **Tax & MVA:** 2-pot view (25% MVA net due + configurable 30% income tax set-aside), Monthly / Bi-Monthly MVA Terms (`Term 1: Jan–Feb` ... `Term 6: Nov–Dec`) / Full Year, Fiken-ready Expenses CSV export, full JSON backup/restore, and 1-tap Clear Sample Data.

## Development
```bash
npm install
npm run typecheck
npm test
npm run build
```
