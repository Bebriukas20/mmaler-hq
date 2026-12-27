# M.Maler HQ Build Log

## 2026-12-26 — v1.0.0 (GitHub Pages Phone-Only PWA)
- Built static, offline-first iPhone PWA modeled on DAYZERO's localStorage + IndexedDB + build-stamped service worker architecture (`base: './'`, `sw.js`, `version.json`).
- Implemented Designer Grok's Paint-Studio v2 visual spec (`#F7F8FA` canvas, `#FFFFFF` cards, Jade `#0D9F6E`, Tangerine `#F06429`, Cobalt `#1E6BFF`, Saffron `#E6A100`, Barlow + IBM Plex Mono, Lucide icons, zero colour dots, zero horizontal overflow).
- Added On-Site & Workshop Refinishing pipelines, persisted exact-minute Shift Timer, 7-day + monthly Calendar, unified Expenses with NS 4102 / Fiken Konto auto-map + override, IndexedDB compressed receipt photos, optional Gemini 3.5 Flash Lite receipt scanner, and 2-pot Tax & MVA with Fiken CSV & JSON backup/restore.

## 2026-12-27 — v1.1.0 (Responsive desktop layout)
- Added a desktop layout for screens 1024px and wider: fixed 248px left sidebar (brand, + New quick-add menu, 5 tabs, Settings at the bottom), desktop top bar with page title plus period/month switcher (Overview), period controls (Tax & MVA) and + Add Job / + Add Expense actions.
- Overview: ring + KPI tiles left, Cashflow + Revenue ex MVA / Effective kr/h / Active jobs right, Active jobs in a 2–3 column grid.
- Jobs: shift timer and filters side by side, 2-column job cards with pipeline progress, next step, logged hours and effective kr/h vs benchmark.
- Calendar: full month grid with job chips and a sticky selected-day panel with "Add Job on this date" (prefills the date).
- Expenses: summary strip and a desktop ledger table with inline editable Fiken Konto, MVA, receipt thumbnail and edit/delete.
- Tax & MVA: side-by-side MVA and Income Tax pots, period breakdown beside Fiken CSV / JSON backup.
- Sheets render as centered dialogs on desktop; mobile (<1024px) layout unchanged. Desktop-only markup is not mounted on mobile.
- Storage keys, IndexedDB receipts, Fiken codes and the Gemini scanner unchanged. version.json now includes appVersion 1.1.0 and the build stamp.
