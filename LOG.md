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

## 2026-12-27 — v1.1.3 (Selected-month pill moved under Cashflow heading)
- Mantas: "i liked more when month overview was at left side and now its a bit too small so make it a bit bigger". The dark selected-month pill (e.g. "Dec · 94 875 kr") is now an HTML pill left-aligned directly under the Cashflow heading, on desktop and mobile. It still follows the tapped month. The floating pill inside the SVG is removed, so the top of the chart is clean; the thin vertical guide on the selected month stays.
- Pill size: desktop 14px IBM Plex Mono, 31px tall, 14px side padding; mobile 12.5px, 20px tall, 12px side padding.
- Desktop chart height 190px -> 210px. Desktop axis labels 11.5px -> 12.5px, month labels 12px -> 13px, revenue line 2.25px -> 2.5px, dots 5px (6px active). The 1:1 CSS-pixel ResizeObserver viewBox stays, so nothing scales up on ultrawide screens.
- Mobile chart height 124px -> 92px. The pill above the mobile chart adds about 29px, and at 124px the expenses/spendable caption under the chart slid under the floating + button on 390×844. At 92px the caption ends about 5px above the button. Mobile labels, strokes and dots unchanged.
- Storage, Fiken Konto codes and the Gemini receipt scanner untouched.

## 2026-12-27 — v1.2.0 (Desktop-only Live mmaler.no monitor)
- Added a Live site monitor card below Active jobs on the Overview tab, desktop only (>= 1024px). It is mounted only when the desktop layout is active, so phones and tablets never render it and never call the pulse endpoint.
- Card: white Paint-Studio card, "Live site monitor" eyebrow, mmaler.no title, Jade status dot and badge ("Live · N active" / "Quiet" / "Reconnecting…"), and an "Open mmaler.no" link. Metrics: Active now, Visits today, Active pages as readable labels (Home, Workshop, Quote form, Price estimate, Contact, town pages), and Last activity ("Just now · Home", "4 min ago · Quote form").
- Signal strip: matte #11161C oscilloscope canvas (116px, devicePixelRatio sharp, ResizeObserver). Flat slate baseline when nobody is on the site; Jade/emerald glowing wave while visitors are active; a travelling ECG-style spike for each new hit in recentHits, tangerine and taller for quote_open / quote_focus. Real data only.
- Polls https://mmaler.no/api/live-pulse every 7s while the desktop tab is visible, refreshes on return to the tab, and shows "Reconnecting…" on errors without console output.
- Data comes from a new anonymous Netlify Function on mmaler.no (netlify/functions/live-pulse.mts, /api/live-pulse, Netlify Blobs) fed by a silent beacon loaded from js/site.js.
- Tests: 8 new unit tests for the path labels and pulse helpers (20 total).

## 2026-12-27 — v1.2.1 (Desktop-only framed live mmaler.no preview)
- Added a framed "mmaler.no · Live site" preview card directly below the Live site monitor on Overview, desktop only (>= 1024px). It is mounted only when the desktop layout is active, so phones and tablets never render the card or load the iframe.
- Header bar: "Live website" eyebrow with a Jade dot, title "mmaler.no · Live site", a Desktop / Phone segmented toggle, Reload, Collapse / Expand, and an "Open" link (new tab).
- Desktop view fills the card width; Phone view centres a 390px frame with a thin #11161C bezel on a #F7F8FA stage. The iframe is 680px tall, lazy-loaded, scrollable, and loads https://mmaler.no/?hq_preview=1 (Reload adds &r=N).
- Collapse / Expand is remembered in localStorage (key mmaler-hq-live-preview-collapsed, default expanded); when collapsed the iframe is unmounted and only the header bar remains.
- mmaler.no now allows framing from https://bebriukas20.github.io and skips its pulse beacon for ?hq_preview=1 and framed pages, so the preview does not count as a visit.

## 2026-12-28 — v1.3.0 (Builders: B2B outreach tracker)
- New "Builders" tab, reachable in one tap: added to the desktop sidebar and as a 6th bottom-nav tab on mobile (Tax label shortened to "Tax" so all six fit at 375px). The mobile quick-add (+) button is hidden on this tab so it does not cover the note fields.
- Pre-seeded with the 16 Sogn builders and property companies emailed on 28 Dec 2026. Stored in localStorage under mmaler_hq_builders_v1. On every load, missing seed entries are added back by stable id or normalized email; existing statuses, notes, edits and custom companies are never overwritten.
- Each card: company, town, email (mailto link + Copy with a 1.5s "Copied" state), "Sent 28 Dec 2026", a status pill that cycles Sent → Replied → Quoted → Won → Pass → Sent, and an inline note that saves as you type.
- Filter bar with counts: All, Sent, Replied, Quoted, Won; a Pass pill appears only when something is marked Pass. "+ Add company" opens the standard sheet (name, town, email, date sent defaulting to today, status defaulting to Sent, optional note).
- JSON backup (Settings and Tax & MVA) now includes the builders list; restoring an older backup without builders leaves the current list as it is.
- Tests: 5 new unit tests (25 total). Version 1.3.0; build stamp updates sw.js cache name and version.json.
