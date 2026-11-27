# Implementation Status

Update this file after each phase. Do not mark a phase complete merely because code was generated.

## Framework migration (Laravel + Inertia foundation)

| Item | Status | Date | Notes |
|---|---|---|---|
| Laravel 13 merged into repo root | Done | 2026-11-27 | Temp scaffold `D:\laragon\www\_suraj-laravel-temp` used; not a nested app |
| Inertia + React + Vite + TS + Tailwind | Done | 2026-11-27 | Primary `npm run dev` / `npm run build` |
| Route parity with Next workspace | Done | 2026-11-27 | `routes/web.php` |
| UI + FactoryStore on Inertia | Done (pending manual QA) | 2026-11-27 | Copy in `resources/js/`; key `suraj-plastic.factory.v6` unchanged |
| Next.js removal | Not started | | Keep `src/` until verified + backup |
| MySQL business schema / APIs | Not started | | Awaiting approved backend phases |
| Authentication (Laravel sessions) | Done (automated tests) | 2026-11-27 | Login, logout, setup, reset password, roles admin/staff, protected routes. Manual browser QA recommended. |
| User management (admin) | Done (basic) | 2026-11-27 | `/admin/users` CRUD; staff forbidden |
| Full-stack MySQL modules (04–10) | Partial | 2026-11-27 | **Receiving E2E on MySQL**; other modules still FactoryStore. See `docs/FULL-STACK-IMPLEMENTATION-STATUS.md` |

Details: `docs/MIGRATION-STATUS.md`, checklist: `docs/MIGRATION-CHECKLIST.md`.

| Phase | Name | Status | Date | Notes |
|---|---|---|---|---|
| 01 | Design System & Application Shell | Ready for review | 2026-11-27 | FE shell/tokens OK. Full-stack audit: no backend, DB, or auth in repo — stack decision pending. |
| 02 | Dashboard | Ready for review | 2026-11-27 | Sample dashboard matching the reference. No live stock or ledger API. |
| 03 | Shared Components & Navigation | Ready for review | 2026-11-27 | Shared UI kit and listing/form/detail page patterns are in place. |
| 04 | Raw Plastic | **Receiving: done (MySQL)**; sorting/stock pending | 2026-11-27 | Receiving list/form/detail/post/cancel via Laravel + Inertia. Sorting/stock/Khata UI still FactoryStore. |
| 05 | Dana Operations | Ready for review | 2026-11-27 | Production, inventory, purchases on local FactoryStore. Manufactured vs purchased kept distinct. |
| 06 | Waste Management | Not started | | |
| 07 | Bag Production | Ready for review | 2026-11-27 | Bag production + finished stock on FactoryStore. Configurable products. Dana consumption reduces Dana stock. |
| 08 | Sales, Purchases & Khata | Ready for review | 2026-11-27 | Orders, invoices, payments, purchases hub, People/Khata tabs. Material and money linked without duplicate postings. |
| 09 | Payroll & Expenses | Ready for review | 2026-11-27 | Operators, Dana Theka, payroll, hall expenses on FactoryStore v6. Wages/expenses linked once to Khata/financeLog. |
| 10 | Reports, Responsive QA & Final Polish | Ready for review | 2026-11-27 | 11 live FactoryStore reports + hub; responsive/visual QA; Waste Phase 6 still not built. |

## Phase completion notes

### Phase 01 — 2026-11-27 (re-audited under full-stack prompts)

**Full-stack audit findings**

| Layer | Finding |
|---|---|
| Frontend | Next.js 14 App Router, React 18, TypeScript, Tailwind, Lucide, Inter. Industrial Emerald shell exists. |
| Backend | **None.** No `src/app/api`, no Laravel/PHP, no controllers/services. |
| Database | **None.** No Prisma, SQL migrations, `.env`, or ORM models. |
| Auth | **None.** No login, sessions, middleware guards, or roles. Header "Admin" is a local label. |
| Persistence today | Browser `localStorage` FactoryStore (`suraj-plastic.factory.v6`) for Phases 04–10 UI work. |

**Pending architecture questions (do not guess)**

1. Backend host: Next.js Route Handlers in this app, or a separate Laravel API under Laragon?
2. Database: MySQL (Laragon default), PostgreSQL, or SQLite for local MIS?
3. Auth: credentials, sessions/JWT, and who may access which modules?

Until these are decided, Phases 02–10 cannot honestly claim full-stack backend/DB delivery. No auth/DB stack was invented in Phase 01.

**Design reference**

- Source image retained as `docs/design-reference/New Suraj Plastic Industry Dashboard.png`
- Also copied to `docs/design-reference/industrial-emerald-dashboard.png` (name expected by phase docs)
- Full-stack prompt pack saved as `docs/cursor-phases/FULL-STACK-IMPLEMENTATION-PROMPTS.md`

**Frontend (Phase 01 scope) — already in place**

Shell, tokens, sidebar, header, responsive drawer, shared button/form/card/table styles. Navigation groups match Phase 01 (plus `/reports` hub from later work; Waste remains placeholder). No routes removed.

**Backend (Phase 01 scope)**

- Audited: nothing to organize beyond documenting absence.
- Authenticated route protection: **not configurable** — no existing auth conventions to reuse.
- No business APIs added (correct for Phase 01).

**Checks (re-verified)**

- `npx tsc --noEmit` passed.
- HTTP 200 for `/`, `/settings`, sample module routes; Waste Register remains placeholder 200.
- No destructive database operations (no database present).

**Earlier Phase 01 notes (original build)**

`D:\laragon\www\SurajPlasticInd` had documentation only: no application, framework, or installed dependencies. The minimum setup is a Next.js 14 App Router application with React 18, TypeScript, and Tailwind CSS. Icons use Lucide. There is no database.

The shell follows the Industrial Emerald reference: deep navy sidebar, emerald selected item, white header, soft slate workspace, and the factory footer line. Theme values live in `src/app/globals.css` and are exposed to Tailwind as `brand` colors.

Active navigation uses emerald `#0D9488`, matching the reference image. Hover uses navy `#1E4668`. The written token table names `#1E4668` as the sidebar active color; that value is the hover/raised state so the selected item can stay emerald, as in the reference.

**Files created**

- `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.mjs`, `postcss.config.js`, `tailwind.config.ts`, `next-env.d.ts`, `.gitignore`
- `src/app/layout.tsx`, `src/app/globals.css`
- `src/app/(workspace)/layout.tsx`, `src/app/(workspace)/page.tsx`, `src/app/(workspace)/[...slug]/page.tsx`, `src/app/(workspace)/not-found.tsx`
- `src/lib/cx.ts`, `src/lib/navigation.ts`
- `src/components/shell/AppShell.tsx`, `Sidebar.tsx`, `Topbar.tsx`, `PageHeader.tsx`, `PlaceholderPage.tsx`, `shell-context.tsx`
- `src/components/ui/Button.tsx`, `Badge.tsx`, `Card.tsx`, `Table.tsx`, `Modal.tsx`, `controls.tsx`

**Routes**

- `/` dashboard shell. The factory overview itself is Phase 2.
- Real placeholder routes for every Phase 1 menu entry: raw material, Dana, waste, bags, sales and purchases, people and finance, reports, and settings.
- Unknown addresses show a not-found state inside the shell.
- Placeholder pages say the workflow is not built. They do not invent records or business rules.

**Checks**

- `npx tsc --noEmit` passed.
- `npm run dev` on port 3000. Pages compiled and returned HTTP 200. No Next.js error overlay.
- Desktop 1440×900: sidebar 240px, settings pinned at the bottom, header date and Admin fit, no horizontal overflow. Collapse narrows the sidebar to 76px and hides labels. Expand restores it.
- Plastic Receiving, search for Payroll, the profile menu’s Settings link, and the notifications panel all navigate or open as labeled.
- Tablet 768px: sidebar is off-canvas, the menu opens a drawer with labels, and choosing a page closes it. No horizontal overflow.
- Phone 390px: single column, no horizontal overflow, search opens from the search button.
- Compared with `docs/design-reference/New Suraj Plastic Industry Dashboard.png`. Sidebar, header, colors, and footer match the shell. The dashboard cards, charts, and balances are not part of this phase.

**Known limitations**

- Search finds menu pages only. Factory records do not exist yet.
- Notifications open an empty state. There is no notification feed, so the bell has no alert dot.
- The header profile is a local “Admin” label. Sign-in is not implemented.
- Table and modal styles are implemented as shared components. They are not mounted because this phase has no records or dialogs to show.
- White text on emerald `#0D9488` is the reference color. It is below the usual 4.5:1 contrast ratio for small text.
- The reference sidebar sample is slightly darker than the specified `#102A43`. The shell uses the specified token.

**Existing functionality**

This directory did not contain an application, so nothing was replaced. `D:\laragon\www\bagFactoryNew` was not modified.

### Phase 02 — 2026-11-27

**Summary**

The dashboard now follows the Industrial Emerald reference: greeting, four stock cards, today's dana summary with a donut, hall bars, quick actions, payable and receivable, and recent activity. There is still no stock, production, or ledger API, so every figure is the design-reference sample and the page says so. Stock cards are separate totals and are not added together. Hall bars are bag production and waste, kept separate from dana output.

The reference prints good output as 820 KG, while White 300 + Colorful 400 + Self-Waste 100 = 800 KG. The 20 KG gap is shown as unaccounted and is not called waste. The 82% mark is the sample sheet's 820 / 1,000. It is not a factory efficiency rule.

The greeting uses the real Pakistan-time hour, so it reads "Good afternoon" after noon rather than the morning text in the mock.

**Files created**

- `src/data/demoDashboard.ts`
- `src/lib/format.ts`
- `src/components/dashboard/DashboardScreen.tsx`
- `src/components/dashboard/charts.tsx`
- `src/app/(workspace)/page.tsx` updated to render the dashboard

**Routes**

- `/` shows the dashboard.
- Quick actions open Plastic Receiving, Plastic Sorting, Dana Production, Bag Production, Waste Register, and Expenses.
- Supplier details open Purchases. Customer details open Sales Invoices. Balance "View All" opens People & Khata.
- Activity rows open the matching module. Activity "View All" opens Production Reports, because there is no activity index yet.
- `/?dashboard=error` shows an error and Retry, with no figures. `/?dashboard=empty` shows an empty state and no zeros.

**Checks**

- `npx tsc --noEmit` passed.
- Desktop 1440px: four KPI cards on one row, no horizontal overflow. Yesterday filter shows an empty production state. Receive Plastic opens `/raw-material/receiving`.
- Tablet 768px: KPI cards in two rows, sidebar off-canvas, no horizontal overflow.
- Phone 390px: one card per row, chart still present, no horizontal overflow.
- Compared with the design reference. Hierarchy, colors, and the sample numbers match. The greeting follows the clock, unaccounted 20 KG is called out, and a sample-data line sits under the subtitle.

**Known limitations**

- No live data contract yet. Do not treat the numbers as factory records.
- Periods other than today (production) and this month (halls) are empty in the sample. No extra chart values were invented.
- Efficiency is the reference illustration only.

### Phase 03 — 2026-11-27

**Summary**

Phase 1–2 UI pieces were extended instead of duplicated. Shared components now cover listing, form, and detail patterns for later modules. Pending module routes use the listing shell with working search, filters, dates, empty table, pagination, draft drawer, confirmation, and toasts. Settings demonstrates the form pattern, tabs, validation, and detail panels. No stock or ledger posts were added.

**Component locations**

- Buttons: `src/components/ui/Button.tsx` (`PrimaryButton`, `SecondaryButton`, `OutlineButton`, `DangerButton`)
- Breadcrumb / PageHeader: `src/components/ui/Breadcrumb.tsx`, `src/components/shell/PageHeader.tsx`
- Search / filters: `SearchInput.tsx`, `FilterBar.tsx`, `DateRangeFilter.tsx`
- Table / pagination: `DataTable.tsx`, `Pagination.tsx`, `Table.tsx`
- Status / summary: `Badge.tsx` (`StatusBadge`), `SummaryCard.tsx`
- Forms: `controls.tsx` (`Field`, `FormField`), `FormSection.tsx`
- Overlays: `Modal.tsx`, `Drawer.tsx`, `ConfirmationDialog.tsx`
- Feedback: `EmptyState.tsx`, `LoadingState.tsx`, `Toast.tsx`
- Tabs / detail: `Tabs.tsx`, `DetailPanel.tsx`
- Page patterns: `src/components/patterns/ListingPage.tsx`, `FormPage.tsx`, `DetailPage.tsx`
- Barrel export: `src/components/ui/index.ts`

**Routes affected**

- All pending module paths use the shared listing shell via `PlaceholderPage`.
- `/settings` uses the shared form/detail demo via `SettingsPage`.
- Dashboard and shell routes are unchanged in behavior.

**Checks**

- `npx tsc --noEmit` passed.
- Plastic Receiving listing: breadcrumb, filters, empty table, pagination, New → drawer → Post → confirmation → toast.
- Settings: disabled Users tab explains why, empty factory name shows validation summary and field error, Detail preview shows detail panels.
- No Next.js error overlay after fixing client props (icons are not passed into client pages).

**Known limitations**

- Listing shells have no real rows yet. Filters and sort operate on an empty dataset by design.
- Draft drawer and Settings save stay in the browser session only.
- Access-control hooks are not implemented; disabled actions currently use explicit reasons where needed.

### Phase 04 — 2026-11-27

**Summary**

Raw plastic is a complete client module: multi-line receiving, separate sorting with KG reconciliation, lot/movement stock views, and person Khata links. Receiving and sorting stay separate documents. Unsorted remainder stays on stock. There is still no backend API; persistence is browser `localStorage` under `suraj-plastic.raw-plastic.v2`, and every screen states that.

Seed data includes a posted 1,000 KG mixed receipt (Gul) so the 300 / 400 / 100 / 200 sorting example can be posted immediately.

**Files created / updated**

- Domain: `src/rawPlastic/types.ts`, `utils.ts`, `seed.ts`
- Store: `src/store/FactoryStore.tsx` (wired into `AppShell`)
- Receiving: `ReceivingListPage.tsx`, `ReceivingFormPage.tsx`, `ReceivingDetailPage.tsx`, `lineHelpers.ts`
- Sorting / stock: `SortingPage.tsx`, `StockPage.tsx`
- People: `PersonPicker.tsx`, `PeopleKhataPage.tsx`
- Routes: `/raw-material/receiving`, `/new`, `/[id]`, `/[id]/edit`, `/raw-material/sorting`, `/raw-material/stock`, `/people/khata`
- Nav: Raw Material + People & Khata marked `pending: false`

**Behavior**

- Receiving: supplier picker (blocks duplicate name/phone), date, multi-line category/color/qty/rate/amount, paid + remaining payable, draft/post/cancel.
- Posted receipts create unsorted or sorted lots, movement history, and Khata payable/payment pairs (no double post on edit reverse).
- Sorting: pick unsorted source lot, input KG, classified outputs, unsorted remainder; outputs + remainder must equal input; cannot exceed available lot KG.
- Stock: sorted/unsorted totals, material/color/supplier groupings, lot filters, movement history per lot.
- People & Khata: one person record, receipt links, ledger from plastic receipts.

**Checks**

- `npx tsc --noEmit` passed.
- HTTP 200 for receiving list/new/detail/edit, sorting, stock, people/khata, settings.

**Missing backend contracts (required before production)**

- People CRUD API with role multi-assign and duplicate-phone/name rules.
- Plastic receipt draft/post/cancel endpoints with line items and paid amount.
- Automatic Khata payable/payment posting rules (idempotent with receipt post).
- Stock lot + movement ledger API; sorting batch create/post with reconciliation validation.
- Configurable material categories (unsorted bucket flag).
- Auth and multi-user concurrency for posting.

**Known limitations**

- Local-only persistence. Clearing site data or resetting demo wipes records.
- Production consumption / adjustments are movement types only; no UI yet (later phases).
- Draft sorting does not reserve stock until posted.

### Phase 05 — 2026-11-27

**Summary**

Dana Operations is a complete client module on the shared FactoryStore (`suraj-plastic.factory.v3`): production batches consume raw plastic lots, inventoriable Dana (Washing White/Colorful, Self-Waste) is separate from scrap, and unaccounted KG is calculated and shown without being posted as waste. External purchases create purchased Dana lots with preserved rates and Khata payable/payment pairs. No server API.

Seed includes Hall A/B, three machines, Dana catalog, Ali Dana Supply, plus 1,000 KG sorted raw feed (White/Colorful) for the dashboard-style 300/400/100/180 (+20 unaccounted) example.

**Files created / updated**

- Domain: `src/dana/types.ts`, `utils.ts`, `ops.ts`
- Factory seed/state: `src/factory/seed.ts`, `src/factory/state.ts`
- Store: `src/store/FactoryStore.tsx` (Dana production/purchase save/cancel)
- UI: `ProductionListPage`, `ProductionFormPage`, `ProductionDetailPage`, `InventoryPage`, `PurchaseListPage`, `PurchaseFormPage`, `PurchaseDetailPage`
- Routes: `/dana/production` (+ new / [id] / edit), `/dana/inventory`, `/dana/purchases` (+ new / [id] / edit)
- Nav: Dana Operations items `pending: false`

**Behavior**

- Production: date, hall, machine, operator, multi raw inputs, good Dana outputs, scrap lines, live reconciliation (input / good / scrap / unaccounted).
- History/detail: batch reference, inputs, outputs, scrap, raw + Dana stock movements.
- Inventory: manufactured vs purchased, White/Colorful/Self-Waste summaries, color/type/source groupings, lot movement history.
- Purchases: multi-line Dana type/color/qty/rate, paid/outstanding, purchased stock + Khata without double posting.

**Checks**

- `npx tsc --noEmit` passed.
- HTTP 200 for Dana production/inventory/purchases routes; Phase 4 receiving still 200.

**Unresolved production rules / missing backend contracts**

- Which raw categories each machine may accept (UI currently allows any available raw lot).
- Whether draft production should soft-reserve stock (currently no reservation until post).
- Official efficiency formula (not invented; not shown as a business KPI).
- Whether scrap should ever enter a waste stock module (Phase 6) vs batch-only today.
- Dana production / purchase / inventory REST APIs with idempotent stock + Khata posting.
- Hall/machine master-data API.
- Auth and concurrency for posting.

**Known limitations**

- Local-only persistence.
- Scrap is recorded on the batch and does not create Dana inventory lots.

### Phase 07 — 2026-11-27

**Summary**

Shopping bag production is a complete client module on FactoryStore (`suraj-plastic.factory.v4`). Configurable products (Suraj, Light Start, Abha, Crystal) drive production. Batches consume Dana lots (type/color), record finished KG and waste KG separately, show unaccounted difference without auto-classifying it as waste, reduce Dana stock, and increase finished goods stock with movement history. No server API. Phase 6 (Waste) was not started.

Seed includes bag machines, four products, and manufactured Dana lots (White 300 / Colorful 200 / Self-Waste 100) so the 70/20/10 → 95/5 example can post immediately.

**Files created / updated**

- Domain: `src/bags/types.ts`, `utils.ts`, `ops.ts`
- Factory: `src/factory/state.ts`, `src/factory/seed.ts`
- Store: `src/store/FactoryStore.tsx` (save/cancel bag production)
- UI: `BagProductionListPage`, `BagProductionFormPage`, `BagProductionDetailPage`, `FinishedStockPage`
- Routes: `/bags/production` (+ new / [id] / edit), `/bags/finished`
- Nav: Bag Production items `pending: false`

**Behavior**

- Entry: date, product, hall, machine, operator, multi Dana inputs (type/color/consumed KG), finished KG, waste KG, live reconciliation.
- History/detail: batch, product, hall/machine/operator, Dana breakdown, finished/waste, Dana + finished movements.
- Finished stock: product-wise available/produced/sold, lot detail movements.

**Checks**

- `npx tsc --noEmit` passed.
- HTTP 200 for bag production and finished stock routes.

**Missing backend contracts**

- Bag product master-data API (configurable products).
- Bag production draft/post/cancel with Dana lot consumption and finished stock posting (idempotent).
- Finished goods inventory + movement ledger; sales outbound (Phase 8).
- Whether bag waste should enter waste stock (Phase 6) vs batch-only.
- Auth and concurrency.

**Known limitations**

- Local-only persistence.
- Phase 6 waste register was skipped; bag waste is batch-only.

### Phase 08 — 2026-11-27

**Summary**

Sales, purchases visibility, and unified People/Khata are on FactoryStore (`suraj-plastic.factory.v5`). Customer orders hold commercial terms without reserving stock. Sales invoices reduce finished bag stock and post receivable (+ optional on-invoice receipt) once. Further money movement uses Payment documents (one Khata row each) with allocations. Purchases hub links existing plastic/Dana purchase modules — no duplicate purchase ledger. Person profiles support multiple roles and Overview / Material / Purchases-Sales / Payments / Ledger tabs.

Seed: Fatima Bags (customer), Imran Operator (worker+customer), finished Abha/Suraj stock for the Abha 100 KG × Rs 500 example.

**Files created / updated**

- Domain: `src/sales/types.ts`, `utils.ts`, `ops.ts`
- Khata types extended: receivable/receipt + sales_invoice/payment_doc references
- Store: customer order, sales invoice, payment document save/cancel
- UI: orders, invoices, payments, purchases hub; PeopleKhata rewritten with tabs
- Routes: `/sales/orders`, `/sales/invoices`, `/sales/payments`, `/purchases` (+ nested new/detail/edit)

**Rules followed**

- Orders ≠ stock movement; invoices move finished KG.
- Invoice posts receivable once; payment docs do not re-create invoice receivables.
- One person, many roles; duplicate name/phone blocked.
- Material qty and financial entries remain separate but referenced.

**Checks**

- `npx tsc --noEmit` passed.
- HTTP 200 for orders, invoices, payments, purchases, people/khata.

**Missing backend contracts**

- Order/invoice/payment REST APIs with idempotent stock + ledger posting.
- Official party ledger debit/credit chart of accounts mapping.
- Cash/bank account masters for payment methods.
- Print/export for invoices and ledgers.
- Auth and concurrency.

**Known limitations**

- Local-only persistence.
- Payment form supplier picker is a filtered select (not full PersonPicker multi-role create).
- Phase 6 waste still not started.

Phase 6 has not been started.

### Phase 10 — 2026-11-27

**Summary**

Factory reports read live FactoryStore data (not hardcoded samples). Hub + group pages + 11 report screens cover raw plastic, supplier-wise plastic, Dana production/stock, production scrap (limited), bag production, finished stock, Khata, payroll, hall expenses, and financial overview (explicitly not profit). Print stylesheet added. Responsive checks at 1440 / 390. Phase 6 waste stock remains unimplemented; Waste Register/Stock nav items stay placeholders.

**Files created / updated**

- Domain: `src/reports/catalog.ts`, `filters.ts`, `aggregations.ts`, `charts.tsx`
- UI: `ReportShell`, `ReportsHubPage`, `CategoryReportPages`, `reportPanels`
- Routes: `/reports` (+ stock/production/financial hubs), `/reports/raw-plastic`, `suppliers`, `dana-production`, `dana-stock`, `waste`, `bag-production`, `finished-stock`, `khata`, `payroll`, `expenses`, `overview`
- Nav: Reports items + Settings `pending: false`; Waste still pending
- Styles: print rules in `globals.css`
- Screenshots: `docs/cursor-phases/qa-screenshots/`

**Checks**

- `npx tsc --noEmit` passed.
- HTTP 200 for all report routes and key module routes; Waste Register still 200 placeholder; dashboard 200.
- Desktop ~1440: navy sidebar, emerald active, soft slate workspace, white cards.
- Mobile ~390: off-canvas sidebar, single-column report hub, no blocking overflow observed.

**Honest gaps**

- Waste report = production scrap only (no reused/sold/disposed stock).
- Dashboard KPIs remain design-reference samples (not live FactoryStore).
- No CSV export; print uses browser print.
- No server/reporting APIs.

**No destructive database operations** were performed (client-only app; no DB).

### Phase 09 — 2026-11-27

**Summary**

Machine operators, Dana Machine Theka (per-KG earnings), weekly/monthly payroll with advances/partials/outstanding, and hall-wise expenses are on FactoryStore (`suraj-plastic.factory.v6`). Approved Theka posts one Khata payable; posted payroll posts one payment Khata row and marks linked Theka paid; posted expenses write one `financeLog` row. No second salary path and no duplicate financial posts on edit reverse/cancel.

Seed: Hall C + Dana Machine 4, Imran/Bilal operators at Rs 5/KG, expense categories (Electricity, Gas, Machine repair, Kitchen, Maintenance, Other).

**Files created / updated**

- Domain: `src/payroll/types.ts`, `utils.ts`, `ops.ts`
- Factory: `src/factory/state.ts`, `src/factory/seed.ts` (operators, expense cats, counters)
- Khata: `theka` / `payroll` reference types + counters
- Store: operator / Theka / payroll / expense save+cancel on `FactoryStore`
- UI: `OperatorsPage`, `ThekaPage`, `PayrollPage`, `PayrollDetailPage`, `ExpensesPage`; PeopleKhata links for theka/payroll
- Routes: `/people/operators`, `/people/operators/theka`, `/people/payroll` (+ `[id]`), `/people/expenses`
- Nav: Operators, Payroll, Expenses `pending: false`

**Behavior**

- Operators: worker, hall/machine, per-KG rate, payment method, profile with Theka/payroll history.
- Theka: explicit approved production KG × historical rate (e.g. 1,000 × Rs 5 = Rs 5,000); draft/approved/rejected/cancelled/paid; optional Dana batch link blocks double-pay.
- Payroll: weekly/monthly/other, advances, deductions, partial paid, outstanding; loads open approved Theka for the worker.
- Expenses: category + Hall A/B/C/General + amount + method + description + optional attachment name; filters by date/category/hall/search.

**Checks**

- `npx tsc --noEmit` passed.
- HTTP 200 for operators, theka, payroll, expenses, people/khata.

**Missing backend contracts**

- Operator / Theka / payroll / expense REST APIs with idempotent Khata + financeLog posting.
- Official payable-KG rule if factory later ties Theka to Dana I/O automatically (currently explicit approved KG only).
- Attachment binary storage (name recorded client-side only).
- Auth and concurrency.

**Known limitations**

- Local-only persistence.
- Expense attachment is a filename string, not file upload storage.
- Phase 6 waste still not started.

## Final project report (Phase 10)

### Completed modules (ready for review)

| Module | Status |
|---|---|
| Shell / design system | Ready |
| Dashboard (sample KPIs) | Ready — sample data only |
| Shared UI / navigation | Ready |
| Raw plastic receiving / sorting / stock | Ready |
| Dana production / inventory / purchases | Ready |
| Bag production / finished stock | Ready |
| Sales orders / invoices / payments / purchases hub | Ready |
| People & Khata | Ready |
| Operators / Theka / payroll / expenses | Ready |
| Reports (11 screens + hubs) | Ready |
| Waste management | **Not started (Phase 06)** |

### Routes implemented

**Operations:** `/`, `/raw-material/*`, `/dana/*`, `/bags/*`, `/sales/*`, `/purchases`, `/people/*`, `/settings`

**Reports:** `/reports`, `/reports/stock`, `/reports/production`, `/reports/financial`, `/reports/raw-plastic`, `/reports/suppliers`, `/reports/dana-production`, `/reports/dana-stock`, `/reports/waste`, `/reports/bag-production`, `/reports/finished-stock`, `/reports/khata`, `/reports/payroll`, `/reports/expenses`, `/reports/overview`

**Placeholders only:** `/waste/register`, `/waste/stock`

### Phase 10 files changed

- `src/reports/*` (catalog, filters, aggregations, charts)
- `src/components/reports/*`
- `src/app/(workspace)/reports/**/page.tsx`
- `src/lib/navigation.ts`, `src/app/(workspace)/[...slug]/page.tsx`
- `src/app/globals.css` (print)
- `docs/cursor-phases/IMPLEMENTATION-STATUS.md`
- `docs/cursor-phases/qa-screenshots/*`

### Tests performed

- `npx tsc --noEmit` — pass
- HTTP 200 — dashboard, all report routes, receiving, Dana, bags, sales, people, payroll, expenses, settings; waste placeholders 200
- Responsive visual — desktop ~1440 (sidebar + cards), mobile ~390 (drawer + single column)
- Reports use FactoryStore seed/posted data (e.g. raw plastic 2,000 KG received)
- Confirmed: no DB; no destructive database operations

### Known issues

1. **Phase 06 Waste** not built — Waste nav is placeholder; Waste report is production scrap only.
2. **Dashboard** still shows design-reference sample numbers, not live store totals.
3. **Client-only** — `localStorage` (`suraj-plastic.factory.v6`); no multi-user sync.
4. **No CSV export** — browser Print only.
5. **Auth / permissions** not implemented.
6. Sales **Payments** are routed but not a primary sidebar item (reachable from sales flows).

### Missing backend integrations

- Auth / sessions / roles
- People, stock, production, sales, payroll, expense REST APIs with idempotent posting
- Server-side reporting endpoints and date aggregations
- Attachment storage
- Chart of accounts / cash-bank masters
- Waste stock API (when Phase 06 is defined)
- Live dashboard metrics API

**Existing functionality preserved.** Stopped after Phase 10 pending approval.
