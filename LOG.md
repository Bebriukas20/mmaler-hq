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

## 2026-12-27 — v1.1.1 (Fluid wide / ultrawide desktop)
- Removed the 1320px desktop workspace cap: the desktop workspace is now full width up to 2400px with horizontal padding clamp(24px, 2.5vw, 48px). The sidebar stays 248px up to 1799px and grows to clamp(260px, 15vw, 290px) from 1800px.
- Overview: the ring grows from 211px to clamp(211px, 15vw, 290px) from 1600px, with a larger centre figure. On screens 1600px and wider the Cashflow chart widens its SVG viewBox so its rendered height stays within clamp(190px, 16vw, 290px) while labels and strokes keep their size. KPI and stat figures, the page title and desktop card padding scale with clamp(). Active jobs: 3 columns from xl, 4 columns from 1920px.
- Jobs: 3-column card grid from 1700px. Calendar: grid/side panel 8/4 up to xl, 9/3 from xl, taller day cells on wide screens. Expenses ledger and Tax & MVA cards expand across the full workspace with wider column spacing.
- Mobile (<1024px) and 1024–1440px desktop unchanged. Storage, Fiken codes and the Gemini scanner untouched.

## 2026-12-27 — v1.1.2 (Compact Cashflow chart)
- The Cashflow chart now draws its SVG viewBox 1:1 with the container's measured CSS pixel width (ResizeObserver), so the tooltip pill, axis labels, month labels, strokes and dots stay at their true pixel size on every screen width, including 1920–2560px.
- Chart height is fixed at 190px on desktop (>= 1024px) and 124px on mobile. 150px was tried on mobile first, but it pushed the expenses/spendable line under the chart beneath the floating + button on 390×844, so mobile stays close to its previous ~113px height. Tooltip pill: 12px text, 24px tall, clamped between the plot edges. Y-axis labels 11.5px, month labels 12px, revenue line 2.25px with 4.5px dots (5.5px active), expenses dashed line 2px.
