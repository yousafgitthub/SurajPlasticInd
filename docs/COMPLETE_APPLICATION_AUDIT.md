# Complete Application Audit — New Suraj Plastic Industry

**Application:** https://test.shopledgerapp.com  
**Project:** New Suraj Plastic Industry – Factory Management System  
**Repository:** https://github.com/yousafgitthub/SurajPlasticInd  
**Inspected branch / commit:** `master` @ `7c99c2a` (`version4`)  
**Audit date:** 8 December 2026  
**Stack:** Laravel 13 (`laravel/framework` ^13.17), PHP 8.3+, Inertia.js, React 18, Vite 6, MySQL  

This is a **read-only** audit. No application code, database records, migrations, or environment settings were changed. No business transactions were created, edited, or deleted.

---

## How this audit was performed

| Source | What was inspected |
| --- | --- |
| **Code** | Routes, migrations, models, posting services, FormRequests, React pages, public Blade site, tests |
| **Live public site** | `https://test.shopledgerapp.com/login` and `/website/*` (home, products, quote, mobile hamburger) |
| **Live HTTP headers** | `/up`, `/login` (read-only). Session cookies are HTTPS `Secure` + `HttpOnly`. No credentials are recorded here. |
| **Authenticated MIS screens** | **Code inspection only.** Staff login credentials were not used. Findings for dashboard, stock, khata, and forms are traced from PHP/React plus existing PHPUnit tests. They are marked **code-confirmed** unless a live screenshot is cited. |

Older documents (`docs/application-audit-report.md`, `docs/application-optimization-security-report.md`, dated 2 December 2026) are **out of date** for expenses, payroll, operators, daily closing, and reports. Those modules now post to MySQL. Waste Register / Waste Stock remain info pages.

---

## 1. Executive summary

The application is a **single-factory MIS**, not a multi-tenant ERP. Posted documents write stock lots, stock movements, and khata entries inside `DB::transaction` with `lockForUpdate`. Draft → posted → cancelled is the document lifecycle. Cancelled documents are kept; posting is not deleted as a normal path.

The factory can already run the core loop in MySQL:

1. Plastic receiving (the live “waste purchase” path)  
2. Optional sorting  
3. Dana purchase and Dana production  
4. Bag production and finished stock  
5. Sales orders / invoices / payments  
6. Expenses, payroll, daily closing  
7. Khata list and reports  
8. A public factory website  

It is **not yet owner-ready** for daily factory use without a short, focused correction pass.

The most important gaps are not “missing ERP modules”. They are **mismatches between labels, stock, and money**:

- The dashboard tile **“Available waste stock” always reads a stock kind that posting never creates.** Waste purchases increase **raw plastic** lots. The owner can buy waste all day and still see 0 KG of “waste stock”.
- The dashboard Dana chip links to **`/dana/stock`**, which is not a route (real route: `/dana/inventory`).
- **Finished bag KG is an independent entered quantity**, not `Dana consumed − Waste KG`. Tests currently allow finished KG to exceed Dana consumed. That contradicts the approved factory rule in this brief.
- **Khata remaining and document outstanding can diverge** after unallocated payments, concurrent payment drafts, or cancelling a receipt/Dana purchase that later had a payment document.
- **Expenses have no person** and unpaid expenses do not create supplier/person outstanding. Profit & loss still includes the full posted amount.
- **Waste Register and Waste Stock** are explanatory pages. Sidebar still presents them as modules.
- **Bag products and machines have no admin screen and no inline Add (+).** Operators on bag production are free text, not the worker directory.
- The **public website** uses the correct company name, has a working quote form and mobile menu, but contact details are empty and product/gallery photos are reused MIS stock images.

The product already has a coherent Industrial Emerald / navy shell, FormRequests on write endpoints, posting tests, and a professional login and public homepage. The next work should be **correctness and factory usability**, not a redesign or extra ERP stages.

**Do not implement until this report is approved.** Do not change stock or accounting formulas without confirming the intended rule, especially bag finished KG.

---

## 2. Findings by priority

Counts below are unique findings in sections A–F. Several items appear in more than one narrative section; they are counted once.

| Priority | Count |
| --- | --- |
| **Critical** | 8 |
| **High** | 18 |
| **Medium** | 22 |
| **Low** | 10 |
| **Total** | **58** |

---

## 3. Architecture (Phase 1)

Single factory ledger. No public REST API. Health check: `GET /up`.

| Layer | Location |
| --- | --- |
| HTTP | `routes/web.php`, `routes/auth.php`, `routes/website.php`, `app/Http/Controllers` |
| Validation | `app/Http/Requests`, plus `*Validation` classes in services |
| Domain | `app/Services/Mis/**` posting services (no repository layer) |
| Formulas | `app/Support/Mis/MisMath.php`, `UnaccountedKg.php`, `DanaLotService.php`, `FinishedLotService.php` |
| Persistence | `app/Models/Mis/**`, migrations `2026_11_27_*` and later additive migrations |
| UI | `resources/js/Pages`, `resources/js/components` |
| Public site | `resources/views/website`, `resources/css/website.css` |

**Auth:** `auth` + `active` + `bootstrapped` for all factory routes. `admin` only for `/administration` and `/admin/*`. Roles: `admin`, `staff`. There are no policies. Any active staff member can post and cancel every factory document.

**Document statuses:** `draft` → `posted` → `cancelled` (`app/Enums/DocumentStatus.php`).

### Core tables

| Area | Tables |
| --- | --- |
| Masters | `mis_people`, `mis_person_roles`, `mis_material_categories`, `mis_material_colors`, `mis_halls`, `mis_machines`, `mis_bag_products`, `mis_dana_categories`, `mis_expense_categories`, `mis_waste_types` |
| Stock | `mis_stock_lots`, `mis_stock_movements` |
| Khata / money | `mis_khata_entries`, `mis_payment_documents`, `mis_payment_allocations`, `mis_finance_log`, `mis_cash_accounts`, `mis_daily_closings` |
| Operations | `mis_plastic_receipts` + lines, `mis_sorting_batches`, `mis_dana_production_batches` + inputs/outputs/wastes, `mis_dana_purchases` + lines, `mis_bag_production_batches` + inputs, `mis_sales_customer_orders` + lines, `mis_sales_invoices` + lines, `mis_expenses`, `mis_payroll_documents` |

`mis_waste_records` / `WasteRecord` exist and are **unused** by posting services. `waste_type_id` on lots is never set by posting.

---

## 4. Intended workflow vs actual implementation

| Intended step | Actual module | Stock effect | Money effect | Verdict |
| --- | --- | --- | --- | --- |
| 1. Waste purchase | **Plastic Receiving** `/raw-material/receiving` | Increases `stock_kind = raw_plastic` | Payable + optional payment on supplier | Works, but labelled “receiving / raw plastic”, not “waste purchase”. Dashboard “waste stock” does **not** show this. |
| 2. Dana purchase | `/dana/purchases` | Increases `dana` lots with `dana_source = purchased` | Same payable/payment pattern | Implemented and tested. |
| 3. Dana production | `/dana/production` | Consumes raw plastic; good output (incl. Self-Waste Dana) increases manufactured Dana; scrap does **not** become a lot | None | Implemented. Loss stays on `unaccounted_kg`. |
| Extra: Sorting | `/raw-material/sorting` | Reclassifies raw lots; must balance | None | Extra vs the simplified 8-step brief, but useful if mixed waste is sorted before Dana. Keep unless the owner wants it hidden. |
| 4. Bag production | `/bags/production` | Consumes Dana; increases finished lot by **entered** `finished_kg`. Waste KG is **not** a stock movement. | None | Hall, machine, operator exist. **Finished KG formula does not match the approved rule.** |
| 5. Sales | Orders + invoices. Stock moves only on **posted invoice** | Deducts finished stock | Receivable + optional receipt | Implemented. Orders do not move stock (correct). Payments live at `/sales/payments` and are **not in the sidebar**. |
| 6. Expenses | `/people/expenses` | None | Finance log `expense_out`. No khata. No `person_id`. | Incomplete vs intended “person + cash vs outstanding”. |
| 7. Stock screens | Raw `/raw-material/stock`, Dana `/dana/inventory`, Finished `/bags/finished` | Posted lots with `available_kg > 0.001` | — | Dana inventory correctly splits manufactured vs purchased. Waste stock screen does not. |
| 8. Khata | `/people/khata` | — | Net remaining = charges − payments. List hides `remaining <= 0`. | Matches “hide zero/negative”. Dual customer+supplier netting and payment/document divergence are the risks. |

---

## A. Critical bugs

Issues that can show the wrong stock, the wrong money, or hide an open balance.

### A1. Dashboard “Available waste stock” is always empty

| | |
| --- | --- |
| **Module/page** | Dashboard |
| **Current behavior** | KPI “Available waste stock” sums `mis_stock_lots.stock_kind = 'waste'`. Waste purchases post as `raw_plastic`. No posting service writes `waste` lots. |
| **Problem** | After a posted waste/plastic receipt, tests show `dashboard.stock.rawPlasticKg` increases and `wasteKg` stays 0. The owner sees “no waste” while raw/waste plastic is sitting in stock. |
| **Expected behavior** | Waste-on-hand should equal posted raw-plastic availability (or a clearly labelled raw/waste plastic total). Do not invent a second waste ledger. |
| **Business impact** | Daily decisions about buying waste vs producing Dana will be wrong. |
| **Priority** | Critical |
| **Files** | `app/Services/Mis/DashboardService.php` (`stockTotals`), `app/Services/Mis/PlasticReceiptPostingService.php`, `resources/js/components/dashboard/DashboardScreen.tsx`, `tests/Feature/Dashboard/DashboardMetricsTest.php` |
| **Minimal solution** | Map the waste KPI to `raw_plastic` (or rename the tile to “Raw / waste plastic” and link to `/raw-material/stock`). Keep a separate Dana and finished total. Confirm with the owner that “waste stock” = plastic receiving lots. |

### A2. Dashboard Dana chip 404

| | |
| --- | --- |
| **Module/page** | Dashboard → Stock overview |
| **Current behavior** | Chip “Dana” href is `/dana/stock`. Real route is `/dana/inventory`. Waste chip href is `/waste/stock` (info page, not lots). |
| **Problem** | Broken navigation from the main owner screen. |
| **Expected behavior** | Dana → `/dana/inventory`. Waste/raw → `/raw-material/stock`. |
| **Business impact** | Staff cannot jump from the dashboard to the real stock screen. |
| **Priority** | Critical (broken primary navigation) |
| **Files** | `resources/js/components/dashboard/DashboardScreen.tsx` (`StockChip` hrefs), `routes/web.php` |
| **Minimal solution** | Fix the three hrefs. Do not add a new `/dana/stock` alias unless you also want a redirect. |

### A3. Finished bag KG is not `Dana consumed − Waste KG`

| | |
| --- | --- |
| **Module/page** | Bag production |
| **Current behavior** | Operator types Finished KG and Waste KG independently. Server stores both. `unaccounted_kg = total_dana_kg − finished_kg − waste_kg`. Finished stock increases by the typed finished KG. `BagProductionTest::test_finished_kg_may_exceed_dana_consumed` allows Dana 50 / finished 100 / waste 0. |
| **Problem** | This audit’s approved factory rule is **Finished KG = Total Dana Consumed − Waste KG**. Current code can inflate finished stock above Dana consumed. |
| **Expected behavior** | Finished KG derived (or strictly validated) as Dana consumed minus waste. Waste remains a recorded quantity; leftover should not silently become bags. |
| **Business impact** | Finished stock, sales availability, and production reports can be overstated. |
| **Priority** | Critical |
| **Files** | `app/Services/Mis/Bags/BagProductionService.php` (`totals`), `app/Services/Mis/Bags/BagProductionValidation.php`, `app/Services/Mis/Bags/BagProductionPostingService.php`, `app/Support/Mis/UnaccountedKg.php`, `resources/js/components/bags/BagProductionFormMysql.tsx`, `tests/Feature/Bags/BagProductionTest.php` |
| **Minimal solution** | **Do not change this until the owner confirms.** If the approved rule stands: auto-fill finished KG on the form, reject post when `finished + waste` does not equal Dana consumed (within KG epsilon), and update the test that currently allows over-finish. If the current “entered finished + unaccounted leftover” rule is actually wanted, keep the code and change the owner-facing copy so it is not presented as Dana − waste. |

### A4. Payment post does not re-check outstanding

| | |
| --- | --- |
| **Module/page** | Payments / Khata record payment |
| **Current behavior** | Outstanding is checked when the **draft is saved** (`PaymentService::validateTarget`). `PaymentPostingService::applyAllocation` locks the invoice/receipt/purchase and adds the amount, then floors outstanding at 0. Two drafts that each allocate the full outstanding can both post. Khata is written for the **full payment amount** in both cases. |
| **Problem** | Cash can be applied twice. Khata remaining can go negative and the person **disappears** from the outstanding list. |
| **Expected behavior** | At post time, lock the target and reject the allocation if it exceeds remaining outstanding. |
| **Business impact** | Incorrect customer/supplier balances; “paid” invoices that still had a second payment posted. |
| **Priority** | Critical |
| **Files** | `app/Services/Mis/Sales/PaymentPostingService.php`, `app/Services/Mis/Sales/PaymentService.php`, `app/Http/Controllers/People/PersonKhataController.php` |
| **Minimal solution** | Inside `applyAllocation`, after `lockForUpdate`, refuse when `amount > outstanding` (non-reverse). Wrap khata `recordForPerson` save+post in one transaction (it currently saves then posts separately). Add a feature test for two concurrent drafts. |

### A5. Unallocated payments reduce khata but not document outstanding

| | |
| --- | --- |
| **Module/page** | Payments form |
| **Current behavior** | A posted payment always writes one khata `receipt`/`payment` for the full amount. Allocations optionally reduce invoice/receipt/purchase outstanding. Unallocated amount is allowed (`unallocated_amount`). The form copy states this. |
| **Problem** | Dashboard customer/supplier outstanding uses **document** outstanding. Khata list uses **entry** remaining. An unallocated 10,000 receipt makes khata look settled while invoices still show unpaid (or the reverse after later allocation mistakes). |
| **Expected behavior** | For this factory, a payment should settle open documents (FIFO is already implemented on the khata “record payment” path). Unallocated cash should be blocked, or it must also be visible as unapplied cash on the person — not silently split two ledgers. |
| **Business impact** | Owner and accountant will argue whose figure is “correct”. |
| **Priority** | Critical |
| **Files** | `app/Services/Mis/Sales/PaymentPostingService.php`, `app/Services/Mis/Sales/PaymentService.php`, `resources/js/components/sales/PaymentFormMysql.tsx`, `app/Services/Mis/DashboardService.php` (`financeTotals`) |
| **Minimal solution** | Require allocations to cover the payment (or auto-FIFO like `recordForPerson`). Display a hard error if unallocated > 0.01. Do not change khata math otherwise. |

### A6. Cancelling a plastic receipt or Dana purchase does not block later payment documents

| | |
| --- | --- |
| **Module/page** | Plastic receiving / Dana purchases cancel |
| **Current behavior** | Invoice cancel refuses if a non-cancelled `PaymentAllocation` exists. Receipt and Dana-purchase cancel delete **that document’s** khata rows only and leave `payment_doc` khata rows in place. |
| **Problem** | Person remaining and document outstanding diverge. Cash that was allocated to a cancelled purchase can remain as a payment with no open target. |
| **Expected behavior** | Same as invoices: refuse cancel until related payment documents are cancelled, or reverse those allocations in the same transaction. |
| **Business impact** | Supplier khata and purchase outstanding no longer tell the same story. |
| **Priority** | Critical |
| **Files** | `app/Services/Mis/PlasticReceiptPostingService.php` (`cancel`), `app/Services/Mis/Dana/DanaPurchasePostingService.php` (`cancel`), `app/Services/Mis/Sales/SalesInvoicePostingService.php` (`cancel` — the correct pattern) |
| **Minimal solution** | Copy the invoice allocation guard onto receipt and Dana-purchase cancel. Add a feature test. |

### A7. Khata list nets customer and supplier on the same person

| | |
| --- | --- |
| **Module/page** | People → Khata |
| **Current behavior** | Remaining = `(payable + receivable) − (payment + receipt)`. Rows with `remaining <= 0` are omitted. A person who is owed 50,000 as a customer and owes 50,000 as a supplier nets to 0 and **vanishes**. The khata **report** keeps payable and receivable separate and includes zero/negative. |
| **Problem** | Hiding zero/negative is correct for a simple collector list. Netting opposite roles is not. Factory people often both supply waste and buy bags. |
| **Expected behavior** | Outstanding list should show customer receivable and supplier payable as separate concerns (two rows or two columns), still hiding true zeroes. History must stay on the person. |
| **Business impact** | Open credit on both sides is invisible on the screen used every day. |
| **Priority** | Critical |
| **Files** | `app/Http/Controllers/People/PersonKhataController.php`, `app/Services/Mis/People/KhataTransactionService.php`, `app/Services/Mis/Reports/FactoryReportService.php` (`khata`), `tests/Feature/People/PersonKhataBalanceTest.php` |
| **Minimal solution** | Split remaining into receivable remaining and payable remaining. Show the person if either side is > 0. Keep one person record (do not split people). |

### A8. Bag / Dana production waste never becomes stock

| | |
| --- | --- |
| **Module/page** | Bag production, Dana production, Waste Stock, dashboard waste KPI |
| **Current behavior** | Dana scrap (`creates_dana_stock = false`) is stored on `mis_dana_production_wastes` only. Bag `waste_kg` is a batch column. Neither writes a lot. Self-Waste Dana (`kind = self_waste`) **does** become Dana stock. `/waste/register` and `/waste/stock` say the register is not built. |
| **Problem** | If the factory treats bag/Dana scrap as reusable waste, stock is understated. If scrap is only a report figure, the sidebar “Waste Stock” module is misleading. |
| **Expected behavior** | Pick one rule and label it. Recommended default for this factory: **do not create a second waste warehouse**. Show scrap on the waste **report**. Point “waste stock” at raw plastic on hand. Self-waste Dana stays in Dana inventory. |
| **Business impact** | Operators look for scrap KG in stock and do not find it; or they double-count if a second ledger is later added carelessly. |
| **Priority** | Critical (because dashboard + nav currently imply a stock that does not exist) |
| **Files** | `app/Services/Mis/Dana/DanaProductionPostingService.php`, `app/Services/Mis/Bags/BagProductionPostingService.php`, `resources/js/components/shell/WasteInfoPage.tsx`, `resources/js/lib/navigation.ts` |
| **Minimal solution** | Do **not** add a waste-lot posting engine in the first implementation pass. Fix labels, dashboard, and nav so they match current posting. Only add scrap-to-stock if the owner explicitly wants scrap reused as raw input. |

---

## B. Workflow improvements

### B1. Waste purchase is named “Plastic Receiving”

| | |
| --- | --- |
| **Module/page** | Sidebar, receiving, dashboard quick action |
| **Current** | Nav: “Plastic Receiving”. Dashboard quick action already says “Waste purchase” and links to `/raw-material/receiving/new`. |
| **Problem** | Two names for one job. Factory staff look for “waste”. |
| **Expected** | One label: “Waste purchase” (or “Waste / plastic receiving”) everywhere. |
| **Impact** | Training friction. |
| **Priority** | High |
| **Files** | `resources/js/lib/navigation.ts`, receiving page titles, `DashboardScreen.tsx` |
| **Minimal solution** | Rename nav/page titles only. Keep URLs to avoid breaking bookmarks. |

### B2. Waste Register and Waste Stock are placeholders in the main nav

| | |
| --- | --- |
| **Module/page** | `/waste/register`, `/waste/stock` |
| **Current** | `WasteInfoPage` explains that scrap lives on production batches. Nav still lists both under Waste Management (`pending: true` is unused by the sidebar). |
| **Problem** | Looks like broken modules. |
| **Expected** | Either hide them and keep `/reports/waste`, or replace them with the scrap report plus a link to raw stock. |
| **Impact** | Owner demo looks unfinished. |
| **Priority** | High |
| **Files** | `resources/js/lib/navigation.ts`, `resources/js/components/shell/WasteInfoPage.tsx`, `resources/js/components/shell/Sidebar.tsx` |
| **Minimal solution** | Remove the two nav items; add “Production scrap” under Reports. Keep the routes as redirects if needed. |

### B3. Payments are not in the sidebar

| | |
| --- | --- |
| **Module/page** | `/sales/payments` |
| **Current** | Full list/new/edit/post/cancel exists. Only reachable from invoice/khata links or URL. |
| **Problem** | Daily cash collection is a primary job. |
| **Expected** | “Payments” under Sales & Purchases (or People & Finance). |
| **Impact** | Staff record cash only as on-document paid amount, skipping later settlements. |
| **Priority** | High |
| **Files** | `resources/js/lib/navigation.ts` |
| **Minimal solution** | Add the nav item. No new screens. |

### B4. Missing Add (+) / master screens

| Master | Dedicated admin page | Inline Add (+) | Gap |
| --- | --- | --- | --- |
| Material category | Yes `/admin/material-categories` | Receiving, sorting | OK |
| Color | Yes `/admin/material-colors` | Receiving, sorting, Dana purchase/production | OK |
| Dana type (“data type”) | No index | Dana purchase/production | OK for daily use; no list to deactivate |
| Person | No directory CRUD | Receiving, Dana purchase, sales order/invoice | **Missing on payments and khata** |
| Hall | No admin page | Dana production, expenses | **Missing on bag production** |
| Machine | No admin page, **no quick-add route** | **Missing** on Dana and bag production | High |
| Operator | Workers list is a directory, not a create form | Dana production, payroll | **Bag production is a text field** |
| Expense category | No admin page | Expenses | OK |
| Bag product | No admin page, **no quick-add route** | **Missing** on bag production, orders, invoices | High |

| | |
| --- | --- |
| **Priority** | High |
| **Files** | `resources/js/components/ui/SelectWithAdd.tsx`, `BagProductionFormMysql.tsx`, `OrderFormMysql.tsx`, `InvoiceFormMysql.tsx`, `PaymentFormMysql.tsx`, `ProductionFormMysql.tsx`, `app/Http/Controllers/Mis/QuickMasterDataController.php`, `routes/web.php` |
| **Minimal solution** | Reuse `SelectWithAdd` + existing quick-add pattern for hall (bag form), person (payments), operator (bag form as dropdown). Add quick-add for **product** and **machine** (small FormRequests, unique-name rules like halls). Do not build a full ERP item master. |

### B5. Bag production operator is free text

| | |
| --- | --- |
| **Current** | `operator` string, max 128. Workers exist as people with role `worker`. |
| **Problem** | Typos create unusable production history; no link to payroll/khata. |
| **Expected** | Dropdown of workers + Add worker (same as Dana production). |
| **Priority** | High |
| **Files** | `BagProductionFormMysql.tsx`, `StoreBagProductionRequest.php`, `mis_bag_production_batches.operator` |
| **Minimal solution** | Keep the column; store the worker name (and optionally `operator_person_id` later). First pass: select from workers without a schema change if the owner accepts name-only. |

### B6. Expenses cannot be attached to a person or create outstanding

| | |
| --- | --- |
| **Current** | Category, hall, amount, method, paid/unpaid. Posted expenses write `mis_finance_log` for the **full amount** even when unpaid. Daily closing includes only `payment_status = paid`. P&L includes every posted expense amount. No `person_id`. |
| **Problem** | Intended: “relevant person”, cash paid vs outstanding. A workshop bill on credit does not appear in supplier khata. |
| **Expected** | Optional person. Unpaid posted expense → payable on that person. Paid → cash out only. P&L rule must be decided (cash vs accrual) and documented — do not silently change P&L. |
| **Priority** | High |
| **Files** | `app/Http/Requests/Expenses/StoreExpenseRequest.php`, `app/Services/Mis/Expenses/ExpenseService.php`, `ExpensePostingService.php`, `ProfitLossService.php`, `resources/js/components/payroll/ExpensesMysql.tsx` |
| **Minimal solution** | Additive: nullable `person_id`. If unpaid and person set, write khata payable on post. Do not change P&L in the same patch unless the owner picks cash-basis. |

### B7. No product / machine / hall / Dana-type / expense-category admin lists

Seeded masters: products Suraj, Light Start, Abha, Crystal; halls A/B/C; Dana machines 1–4; bag machines 1–2; expense categories Electricity, Gas, Machine repair, Kitchen, Maintenance, Other.

| | |
| --- | --- |
| **Problem** | Factory cannot rename or add a bag line without a developer or a quick-add that does not exist yet. |
| **Expected** | Lightweight admin lists (same as colors/categories) **or** inline Add (+) only. Not both required. |
| **Priority** | High |
| **Files** | `database/seeders/MisMasterDataSeeder.php`, admin controllers under `app/Http/Controllers/Admin` |
| **Minimal solution** | Quick-add first (B4). Admin index only if the owner needs deactivate/rename. |

### B8. Sorting is an extra step (keep, but clarify)

Sorting is implemented, balanced, and tested. The simplified workflow does not mention it. Mixed waste often needs it before Dana.

| **Priority** | Medium |
| **Minimal solution** | Keep. Add one sentence on receiving: “Sort mixed lots here before Dana production.” |

### B9. Sales orders vs invoices

Orders do not move stock; invoices do. That is correct. For a small factory, forcing an order before every sale adds work.

| **Priority** | Medium |
| **Files** | `SalesOrderController`, `SalesInvoiceController`, Invoice form `fromOrderMode` |
| **Minimal solution** | Keep direct invoice create (already works). Make “from order” optional, not the default story on the dashboard (dashboard already goes to `/sales/invoices/new`). |

### B10. Person reuse vs duplicate people

`PersonService::findExisting` matches case-insensitive name **or** exact phone and reuses the first row. No unique index on name or phone. Import/old rows can already be duplicates. Same-name people with open balances both show on khata (tested).

| **Priority** | Medium |
| **Files** | `app/Services/Mis/People/PersonService.php`, `tests/Feature/People/PersonReuseTest.php` |
| **Minimal solution** | Confirm-on-reuse UI (“Use existing Abbas?”). Do not merge historical people automatically. Unique phone (nullable) is enough if the owner wants a hard stop. |

### B11. Khata ledger shows only payment/receipt rows

Charges stay on source documents. Totals still include charges.

| **Priority** | Medium |
| **Files** | `KhataTransactionService::payments`, `PeopleKhataMysql.tsx` |
| **Minimal solution** | Add a “documents” sublist (invoices/receipts/payroll) on the person panel, or a link to the khata report. Do not duplicate charge rows. |

### B12. Purchases hub counts drafts and cancelled

| | |
| --- | --- |
| **Current** | `receiptCount` / `danaCount` are `::query()->count()` with no status filter. Outstanding sums are posted-only. |
| **Priority** | Medium |
| **Files** | `app/Http/Controllers/Sales/PurchasesHubController.php` |
| **Minimal solution** | Count posted only. |

---

## C. UI/UX improvements (page by page)

Design tokens in `resources/css/app.css`: navy `#0b2942`, emerald `#0d9b8e`, workspace `#f4f7fb`, 14px body, 24px page titles. Public site uses a separate `website.css` (Plus Jakarta Sans). Do not redesign the shell.

**Authenticated screens were not click-tested on the live host** (no staff login in this read-only pass). UI notes below are from current React/CSS plus the live login and public site.

### C1. Login — live verified

Professional split layout, correct company name, Sign in / Remember me / Forgot password. Submit disables while processing.

| Finding | Priority | Files |
| --- | --- | --- |
| Left-panel slogan “Innovative Packaging Solutions for a Better Tomorrow” does not match the public tagline “Quality Bags. Better Tomorrow.” | Low | `resources/js/components/auth/AuthShell.tsx` |
| Placeholder email `suraj@email.com` is fine; do not invent a real address | Low | `Pages/Auth/Login.tsx` |
| Live session cookie is `Secure` + `HttpOnly` + `SameSite=Lax` | OK | Live `/login` headers |

### C2. Dashboard

| Finding | Priority | Notes |
| --- | --- | --- |
| Waste KPI wrong (A1) | Critical | See A |
| Dana chip 404 (A2) | Critical | See A |
| Welcome banner uses a large factory photo; previous UI audit flagged it as heavy on small screens | Medium | `app.css` `.dash-welcome-photo` |
| “Production unaccounted” is useful for supervisors, noisy for the owner | Medium | Move below finance or behind a details link |
| `hallsThisMonth` is computed and never rendered | Low | `DashboardService.php`, `DashboardScreen.tsx` |
| Quick actions are the right six jobs | OK | Waste / Dana purchase / Dana production / Bag / Sale / Expense |
| Greeting emoji in the H1 | Low | Optional remove for a more formal owner demo |

Recommended hierarchy (no extra ERP cards):

1. Stock: raw/waste plastic, purchased Dana, manufactured Dana, finished bags  
2. Today: waste purchased KG, Dana produced KG, bags produced KG, sales PKR, expenses PKR  
3. Money: customer outstanding, supplier outstanding, cash (link to Daily Closing)  
4. Recent documents  
5. Unaccounted production (secondary)

### C3. Sidebar and navigation

Navy sidebar, group labels, collapse, mobile overlay with Escape-to-close (`Sidebar.tsx`).

| Finding | Priority |
| --- | --- |
| Waste Register / Stock look like live modules (B2) | High |
| Payments missing (B3) | High |
| “Frontend Website” opens a new tab — good | OK |
| Daily closing history and administration are correctly kept out of the main list | OK |

### C4. Headers, breadcrumbs, listings

Shared `PageHeader`, `ListingPage`, `FormPage` (max width 1280px), `DataTable`, `Pagination`, `SearchInput`, `EmptyState`. Receiving, Dana, bags, orders, invoices, payments, payroll, workers, and khata paginate.

| Finding | Priority | Files |
| --- | --- | --- |
| Sales order/invoice lines still use stacked bordered cards, not `ErpLineTable` | Medium | `OrderFormMysql.tsx`, `InvoiceFormMysql.tsx` |
| Dana purchase lines are closer to a table but not the shared ERP line pattern everywhere | Medium | `PurchaseFormMysql.tsx` |
| List pages rely on Inertia navigation; `LoadingState` is unused at page level | Low | `LoadingState.tsx` |
| Expenses are create-on-the-list (no document show/edit) | Medium | `ExpensesMysql.tsx` — acceptable if post/cancel stay obvious |

### C5. Forms, dropdowns, Add (+)

See B4. `SelectWithAdd` is the pattern to copy. Confirmation dialogs exist for post.

| Finding | Priority |
| --- | --- |
| Client validation is mostly `required`; money and stock rules are server-side (correct). Show the `form` error summary consistently (FormPage already supports it). | Medium |
| Duplicate submit: Inertia idempotency header + `processing` / `useMutationBusy`. Good. Requests without the header still save (`DuplicateSubmissionTest`). | Medium |

### C6. Tables, badges, summaries

`StatusBadge` / `Badge` used for draft/posted/cancelled and khata unpaid/partial/paid. Summary cards exist on listings.

| Finding | Priority |
| --- | --- |
| Khata hides settled people (intended) but also hides net-zero dual-role people (A7) | Critical |
| Wide tables need horizontal scroll wrappers (already used in `ErpLineTableWrap`) — keep that on remaining card-style line forms | Medium |

### C7. Modals

`Modal.tsx` traps Tab, focuses first field, restores overflow, closes on Escape. Previous UI audit’s focus bug is fixed. Quick-add modals exist for category, color, Dana type, hall, operator, expense category.

### C8. Reports UI

Hub cards in `resources/js/reports/catalog.ts`. CSV and print-PDF are **client-side** (`resources/js/lib/reportDownload.ts`). Print uses `window.print()` on generated HTML.

| Finding | Priority |
| --- | --- |
| No product/category/color **filter dropdowns**; dimensions appear as grouped columns after a date range | Medium |
| Combined stock and finished-stock reports have date filter **off** | Medium |
| PDF HTML interpolates cell text without escaping | Medium (security, see E) |
| Waste report catalog still marked `limited` | Low — accurate |

### C9. Stock screens

Raw stock splits sorted/unsorted. Dana inventory splits manufactured/purchased. Finished stock has product rows and movements.

| Finding | Priority |
| --- | --- |
| Naming “Raw Plastic Stock” vs owner language “waste stock” | High (B1/A1) |
| Waste Stock page is not a stock screen | High |

### C10. Khata screens

Search, pagination, remaining highlight, record-payment modal. Ledger lists cash rows only.

### C11. Public website — live verified

See section F.

### C12. Responsive / mobile (public live; MIS code)

| Finding | Priority | Evidence |
| --- | --- | --- |
| Public desktop nav wraps “Contact Us” onto a second line | High | Live products page; CSS `flex-wrap: wrap` at 1024px in `website.css` |
| Public hamburger exists, opens, includes Request a Quote | OK | Live 390px viewport |
| MIS sidebar is off-canvas below `lg` | OK in code | `Sidebar.tsx` |
| Dashboard welcome photo hidden/heavy on small screens | Medium | `app.css` |

---

## D. Missing features (only if needed for this factory)

Do **not** add warehouses, batches-as-config, multi-company accounting, or extra production stages.

| Feature | Why it is justified | Priority |
| --- | --- | --- |
| Inline Add (+) for product and machine | Cannot record today’s bags if a new SKU/machine appears | High |
| Payments in the main nav | Daily cash | High |
| Waste/raw labelling + dashboard mapping | Owner stock view | Critical (A1) |
| Optional person on unpaid expenses | Credit workshop bills | High |
| Worker dropdown on bag production | Operator history | High |
| Confirm bag finished-KG rule | Stock integrity | Critical (A3) |
| Split khata receivable vs payable | Dual-role people | Critical (A7) |
| Persist website quote/contact to a table or mailbox the owner actually reads | Enquiries currently go to `Log::info` and optional mail | High |
| Public contact details (owner-supplied) | Empty footer/contact | High |
| Real product/gallery photos (owner-supplied) | Repeated stock photos | High |

**Not missing (do not build now):** second warehouse, barcode, BOM, full general ledger, shop checkout, waste-lot engine (unless owner insists after A8).

---

## 5. Dashboard audit (Phase 5)

Data: `DashboardController` → `DashboardService::build()` (Asia/Karachi). Posted MySQL only. Empty/sample figures are tested not to appear.

| Wanted for the owner | Present? | Accurate? |
| --- | --- | --- |
| Waste stock | Tile exists | **No** — reads unused `waste` kind (A1) |
| Purchased Dana stock | Combined “Dana” only | Inventory page splits; dashboard does not |
| Manufactured Dana stock | Combined into Dana | Same |
| Finished bag stock | Yes | Yes (`finished` lots) |
| Today’s purchases | Waste KG only, not PKR | KG is posted receipts today; Dana purchase PKR not shown |
| Today’s Dana production | Yes | `total_good_output_kg` |
| Today’s bag production | Yes | `finished_kg` (inherits A3 if finished is overstated) |
| Today’s sales | Yes, amount | Posted invoice `total_amount` |
| Customer outstanding | Yes | Sum of **invoice** outstanding, not khata remaining (A5) |
| Supplier outstanding | Yes | Receipt + Dana purchase outstanding; **excludes payroll** |
| Today’s expenses | No (all-time posted expenses) | All-time, paid+unpaid |
| Cash received / paid | No | Lives on Daily Closing |
| Recent transactions | Yes, last 8 posted | OK |
| Stock warnings | No | Not required if KPIs are correct |

Payroll outstanding is not on the dashboard (acceptable if Khata/Payroll remain one click away).

---

## 6. Stock and accounting verification

### Stock chain (code-confirmed)

| Event | Lot kind | Movement | Sign |
| --- | --- | --- | --- |
| Plastic receipt post | `raw_plastic` | `receipt_in` | +KG |
| Sorting post | reclass raw lots | sorting movements | balanced |
| Dana production input | raw ↓ | `production_out` | −KG |
| Dana production good output | `dana` manufactured | `production_in` | +KG |
| Dana purchase | `dana` purchased | `purchase_in` | +KG |
| Bag input | dana ↓ | `bag_out` | −KG |
| Bag finished | `finished` per product | `production_in` | + entered finished KG |
| Sale invoice | finished ↓ | `sale_out` | −KG |

Weighted average rate on receipt/Dana purchase: `(before × avg_rate + qty × rate) / next_qty`. FIFO-style consume is used where lot is chosen on the form.

Cancel reverses that document’s movements and deletes those movement/khata rows (not `is_reversal` rows). Empty lots touched by the reversal may be deleted only with no remaining movements (`StockLot::deleteEmptyOrphansTouchedBy`).

**Concurrency:** `firstOrCreate` on lots is locked after insert race; unique keys are missing on lot identity (see E).

### Money chain (code-confirmed)

| Document | Charge | Cash on document | Later cash |
| --- | --- | --- | --- |
| Plastic receipt / Dana purchase | khata `payable` = total | khata `payment` = paid | payment_doc `payment` + allocation |
| Sales invoice | `receivable` = total | `receipt` = received | payment_doc `receipt` + allocation |
| Payroll | `payable` = net | `payment` = paid | no payment document |
| Expense | none | finance_log full amount; cash book only if paid | none |

`outstanding = max(total − paid_or_received, 0)`. Payment status unpaid/partial/paid on invoices.

**P&L:** Revenue = posted invoice totals. Material cost = raw consumed in Dana production + purchased Dana consumed in bags. Manufactured Dana is not costed twice. Operating expenses = posted payroll **net_payable** + **all posted expenses** (including unpaid). Inventory remaining is not expense. Documented in `ProfitLossService` comments.

---

## 7. Reports audit (Phase 6)

| Needed report | Exists | Filters | CSV / print |
| --- | --- | --- | --- |
| Waste purchase | `/reports/raw-plastic` | Client date; material/color as breakdown, not dropdown | Yes |
| Dana purchase | `/reports/dana-purchase` | Date | Yes |
| Dana production | `/reports/dana-production` | Date | Yes |
| Bag production | `/reports/bag-production` | Date | Yes |
| Sales | `/reports/sales` | Date | Yes |
| Expense | `/reports/expenses` | Date; category/hall aggregated | Yes |
| Stock | `/reports/stock-report`, dana-stock, finished-stock | Date **off** on combined + finished | Yes |
| Customer / supplier khata | `/reports/khata` | Date + person search; extra customer/supplier exports | Yes |
| Suppliers (plastic) | `/reports/suppliers` | Date + search | Yes |
| Payroll / P&L / overview | Yes | P&L is server month/year | Yes |

Most reports load the posted set and filter dates in the browser (`resources/js/reports/mysqlFactory.ts`). Fine at current volume; will hurt when history grows.

**Do not add** reports that have no data (separate waste-lot report, multi-warehouse).

Waste report is production scrap — keep, mark as scrap not stock.

---

## F. Public website improvements

**Live URL:** `https://test.shopledgerapp.com/website`  
**Company name in code and UI:** New Suraj Plastic Industry. Correct.

| Area | Live / code finding | Priority |
| --- | --- | --- |
| Homepage hero | Real layout, factory photography, two CTAs (Products / Quote). Copy is generic but not lorem ipsum. | OK baseline |
| Introduction | Manufacturing-first language; no invented certifications or capacity numbers | OK |
| Products | Five cards: Shopping Bags, Printed Bags, Customized Bags, Plastic Packaging, Dana/Granules. Same two photos cropped differently. | High (photos + owner-approved names) |
| Manufacturing / quality | Process steps; mentions gauge and seal strength as quality aims — **not** certified claims, but still generic | Medium — confirm wording with owner |
| Gallery | Six tiles, two source images | High |
| Contact | Footer and contact page: “Phone, email, and location can be added when configured.” Live host has no `WEBSITE_*` values. | High |
| Quote | Form works structurally (CSRF, validation). Success message exists. **Not submitted** in this audit (would create a log/mail). | High (inbox + persistence) |
| Desktop nav | Links wrap; Contact Us drops to a second line under the bar; Request a Quote is correctly on the right | High |
| Mobile nav | Hamburger at 390px; menu includes all links + Request a Quote | OK |
| Quote positioning | Header CTA + hero + footer. Correct. | OK |

**Quote/contact backend**

- `QuoteRequestController`: validates, `Log::info` of the payload, mails only if `WEBSITE_QUOTE_EMAIL` is set **and** mailer is not `log`.
- `ContactEnquiryController`: validates, logs, no mail.
- No database table, no throttle, no duplicate guard.

If mail is `log` on staging, the owner will never see quotes.

### Owner must supply (do not invent)

- Phone, email, WhatsApp, street address  
- Quote inbox email  
- Receipt header address/phone (Settings)  
- Real product names sold (vs seeded Suraj / Light Start / Abha / Crystal)  
- Real photos of the floor, bags, and printing  
- Which quality sentences are allowed  
- Whether Dana/granules should be a public product at all  

---

## E. Performance and security

### What is already sound

- Passwords hashed; login 5 attempts per email+IP; inactive users rejected; setup locked after first admin  
- CSRF on web + public forms (`@csrf`)  
- No `$guarded = []`, no `Model::create($request->all())`  
- Query builder / bound `whereRaw`  
- No `{!! !!}` in Blade, no `dangerouslySetInnerHTML` in React  
- No file-upload endpoint  
- Inertia shares user id/name/email/role and company name/address/phone — not secrets  
- Posting services use transactions and row locks  
- Duplicate post of the same document is rejected  
- Security headers on login: `nosniff`, `SAMEORIGIN`, referrer, permissions policy  
- Live session cookie: `Secure`, `HttpOnly`, `SameSite=Lax`  
- PHP 8.3.37 on the test host  

### E1. Any staff member can change company settings

| **Priority** | High |
| **Files** | `UpdateCompanySettingsRequest.php` (`authorize` = logged-in), `routes/web.php` `PUT /settings` |
| **Minimal solution** | Require `admin` middleware or `isAdmin()` in `authorize()`. |

### E2. Browser factory-store import can post expenses and payroll

| **Priority** | High |
| **Files** | `FactoryLocalStorageImportController.php`, `FactoryLocalStorageImportService.php`, `POST /mis/factory-store/import` |
| **Current** | Any staff user POSTs arrays; `status: posted` is trusted; checksum only blocks the identical payload. |
| **Minimal solution** | Admin-only, or remove the route after migration. Validate amount/date/status. |

### E3. Last administrator can be demoted or deactivated

| **Priority** | Medium |
| **Files** | `UserController.php`, `UpdateUserRequest.php` |
| **Minimal solution** | Refuse if this is the last active admin. |

### E4. Public quote/contact: no throttle, PII in logs

| **Priority** | High |
| **Files** | `QuoteRequestController.php`, `ContactEnquiryController.php` |
| **Minimal solution** | `throttle:5,1`. Stop logging full payloads in production. Persist to a table or guaranteed mailbox. |

### E5. Stock lot identity is not unique

| **Priority** | Medium |
| **Files** | `FinishedLotService`, `DanaLotService`, `PlasticReceiptPostingService` `firstOrCreate` |
| **Risk** | Two concurrent first posts can create two lots for the same product/Dana key. Sequential tests merge; they do not prove the race. |
| **Minimal solution** | Unique indexes matching each `firstOrCreate` key. Additive migration only. |

### E6. Idempotency key can stick at `processing`

| **Priority** | Medium |
| **Files** | `PreventDuplicateMutations.php`, `mis_idempotency_keys` |
| **Minimal solution** | Expire `processing` keys older than N minutes so a killed request can retry. |

### E7. Report print HTML is not escaped

| **Priority** | Medium |
| **Files** | `resources/js/lib/reportDownload.ts` |
| **Minimal solution** | Escape `<>&"` in headers and cells before building the print document. |

### E8. Information disclosure / TLS extras (live)

| Finding | Priority |
| --- | --- |
| `X-Powered-By: PHP/8.3.37` on responses | Low — disable in PHP/LiteSpeed |
| No `Strict-Transport-Security` | Medium — set at the web server for HTTPS |
| `/up` has no security headers (health stack) | Low |
| APP_DEBUG was **not** proven from this pass (login renders normally; no stack trace collected) | Needs a staging check after deploy: `APP_DEBUG=false` |

### E9. Performance

| Finding | Priority |
| --- | --- |
| Khata N+1 from the 2 Dec audit is **fixed** (grouped subquery) | OK |
| Reports load full posted history into the browser | Medium at scale — add server date filters when rows grow |
| `FactoryReportService::khata` loads all entries then groups in PHP | Medium |
| Dashboard is multiple aggregates, not row loops — acceptable | OK |
| Purchases hub counts unfiltered documents (B12) | Medium |

### E10. Test coverage gaps

Covered: auth, receipts, sorting, Dana purchase/production, bags (including over-finish), invoices, payments (happy path), khata hide zero/negative, person reuse, payroll khata, expenses, daily closing, P&L, dashboard posted-only, duplicate receipt post.

**Missing tests:** concurrent payment allocation; receipt/Dana cancel with a later payment document; dual-role khata list; expense-with-person (path does not exist); last-admin protection; website quote/contact throttle; bag finished = Dana − waste (if that rule is confirmed).

---

## A–F finding index (for every item required by the brief)

Critical and high items are fully specified in A–F above. Medium/low items follow the same fields in condensed form:

| ID | Module | Problem | Expected | Impact | Priority | Files | Minimal solution |
| --- | --- | --- | --- | --- | --- | --- | --- |
| M1 | Dashboard | No purchased vs manufactured Dana split | Two stock numbers | Owner cannot see bought vs made Dana | Medium | `DashboardService.php`, `DashboardScreen.tsx` | Reuse inventory `totals` |
| M2 | Dashboard | No today’s expense PKR / cash | Today expense + link to Daily Closing | Incomplete daily picture | Medium | `DashboardService.php` | One extra posted-today expense sum; do not duplicate the cash book |
| M3 | Dashboard | Unaccounted block is prominent | Secondary | Visual noise | Medium | `DashboardScreen.tsx` | Move down |
| M4 | Reports | No product/color dropdown filters | Optional filters where data exists | Harder monthly review | Medium | `MysqlFactoryReportPanels.tsx`, report controllers | Server `product_id` / `category_id` query params |
| M5 | Reports | Stock/finished date filter off | Period or “as at today” label | Confusion | Medium | catalog + panels | Label “current on-hand” or add as-at date |
| M6 | Reports | Client-side date filter | Server filter | Scale | Medium | `mysqlFactory.ts` | Pass `from`/`to` to controllers |
| M7 | Sales forms | Line items as cards | `ErpLineTable` | Crowded forms | Medium | `OrderFormMysql.tsx`, `InvoiceFormMysql.tsx` | Reuse receiving table pattern |
| M8 | Expenses | No show/edit document | List + cancel is OK; edit unpaid draft would help | Inconsistent vs other docs | Medium | `ExpenseController` | Only if drafts are used |
| M9 | P&L | Unpaid expenses in net profit | Owner-chosen cash vs accrual | Misstated profit | Medium | `ProfitLossService.php` | Document on the report; change only after owner choice |
| M10 | Users | Last admin can be removed | Block | Lockout | Medium | `UserController.php` | Guard |
| M11 | Lots | No unique natural key | Unique + lock | Duplicate lots | Medium | lot services + migration | Unique index |
| M12 | Idempotency | Stuck `processing` | Expire | Staff cannot retry | Medium | `PreventDuplicateMutations.php` | TTL |
| M13 | Print PDF | Unescaped cells | Escaped | XSS in print window | Medium | `reportDownload.ts` | Escape |
| M14 | Public quality copy | Generic “gauge, seal strength” | Owner-approved | Over-claim risk | Medium | `quality.blade.php`, `manufacturing.blade.php` | Edit after owner text |
| M15 | Purchases hub | Counts drafts | Posted counts | Wrong summary | Medium | `PurchasesHubController.php` | Filter status |
| M16 | Khata | Ledger omits charges | Show linked documents | Incomplete history on screen | Medium | `PeopleKhataMysql.tsx` | Links |
| M17 | Person | No unique phone | Unique nullable phone | Duplicates | Medium | `PersonService`, migration | Unique phone |
| M18 | Settings | Staff can edit | Admin only | Branding hijack | High | see E1 | Admin gate |
| M19 | Website | Empty contact | Configured contact | Cannot call the factory | High | `config/website.php`, live `.env` (server only) | Owner values |
| M20 | Website | Reused photos | Real photos | Looks like a template | High | `product-categories.blade.php`, `gallery.blade.php` | Owner assets |
| M21 | Website | Desktop nav wrap | Single row or earlier hamburger | Unprofessional header | High | `website.css` ~1024px | Reduce gap / slightly earlier breakpoint |
| M22 | Website | Quotes only logged | Mail + store | Lost leads | High | quote/contact controllers | Table or guaranteed mail |
| L1 | Auth slogan mismatch | Align taglines | Polish | Low | `AuthShell.tsx` |
| L2 | Dead `*Page.tsx` / `FactoryStore` / `reportPanels.tsx` | Remove later | Confusion for developers | Low | `resources/js` |
| L3 | `pending` on waste nav unused | Use or delete | Low | `navigation.ts` |
| L4 | Example PHPUnit files | Delete | Noise | Low | `tests/Feature/ExampleTest.php` |
| L5 | `X-Powered-By` | Hide | Low | hosting |
| L6 | `/up` headers | Optional | Low | health route |
| L7 | Greeting emoji | Optional | Low | `DashboardScreen.tsx` |
| L8 | `hallsThisMonth` unused | Render or drop | Low | dashboard |
| L9 | Attachment name string on expenses | Fine (no upload) | Low | expenses |
| L10 | No CSP | Optional later | Low | `SecurityHeaders.php` |

---

## 8. Recommended implementation phases

Small phases, each shippable, each preserving posting math unless that phase’s job is a confirmed formula fix. **No migrate:fresh, no column drops, no broad refactor.**

### Phase 0 — Confirm two rules with the owner (no code)

Dependencies: none.

1. Bag finished KG: derived `Dana − waste`, or entered with unaccounted leftover (current tests)?  
2. Expenses: cash-only, or unpaid credit on a person? P&L cash vs accrual?  
3. Scrap: report-only, or reusable waste stock?  
4. Public contact/photos/product names.

**Do not start Phase 2 bag-formula work until (1) is answered.**

### Phase 1 — Stop showing the wrong stock (Critical display)

Dependencies: none. Does **not** change posting.

- Map dashboard waste KPI to raw plastic (or rename).  
- Fix Dana/waste/finished chip links.  
- Split dashboard Dana into purchased vs manufactured (inventory already has the numbers).  
- Relabel nav “Plastic Receiving” → “Waste purchase” (keep URL).  
- Hide Waste Register/Stock from nav; link scrap report.

**Files:** `DashboardService.php`, `DashboardScreen.tsx`, `navigation.ts`, `Sidebar.tsx` (if pending badge), tests in `DashboardMetricsTest.php`.

### Phase 2 — Money integrity (Critical posting guards)

Dependencies: none. Does **not** change formulas for KG.

- Re-check allocation cap at payment post.  
- Require allocations (or auto-FIFO) so khata and documents stay aligned.  
- Block receipt/Dana-purchase cancel when a live payment allocation exists.  
- Split khata list into receivable vs payable remaining; still hide true zeroes.

**Files:** `PaymentPostingService.php`, `PaymentService.php`, `PlasticReceiptPostingService.php`, `DanaPurchasePostingService.php`, `PersonKhataController.php`, `KhataTransactionService.php`, `PeopleKhataMysql.tsx`, new tests.

### Phase 3 — Factory form speed (High UX)

Dependencies: Phase 1 labelling helps training; can run parallel with Phase 2.

- Add (+) product, machine, hall (bag), person (payments), operator dropdown on bags.  
- Payments in sidebar.  
- ErpLineTable on sales lines if time remains.

**Files:** `QuickMasterDataController.php`, new FormRequests/rules, `BagProductionFormMysql.tsx`, `PaymentFormMysql.tsx`, `OrderFormMysql.tsx`, `InvoiceFormMysql.tsx`, `navigation.ts`, `routes/web.php`.

### Phase 4 — Expenses and P&L (only after Phase 0)

Dependencies: owner answers on expenses.

- Optional `person_id` (additive). Unpaid + person → khata payable.  
- Label P&L for unpaid expenses; change inclusion only if requested.

**Files:** new additive migration, `StoreExpenseRequest.php`, `ExpenseService.php`, `ExpensePostingService.php`, `ExpensesMysql.tsx`, `ProfitLossService.php`, tests.

### Phase 5 — Bag finished KG (only after Phase 0)

Dependencies: owner confirms A3.

- Auto-calc + validate. Update `BagProductionTest`.  
- Form helper text.

**Files:** `BagProductionService.php`, `BagProductionValidation.php`, `BagProductionFormMysql.tsx`, `BagProductionTest.php`.

### Phase 6 — Dashboard owner view and reports

Dependencies: Phase 1 (correct stock). Phase 2 (outstanding matches khata).

- Today’s expenses; link to Daily Closing for cash.  
- Demote unaccounted block.  
- Server date filters on the busiest reports; escape print HTML.  
- Posted-only counts on purchases hub.

**Files:** `DashboardService.php`, `DashboardScreen.tsx`, `FactoryReportController.php`, `mysqlFactory.ts`, `reportDownload.ts`, `PurchasesHubController.php`.

### Phase 7 — Public website (client-facing)

Dependencies: owner-supplied contact and photos.

- Fix desktop nav wrap.  
- Wire `WEBSITE_*` on the server (no secrets in git).  
- Throttle quote/contact; persist or mail reliably.  
- Replace reused images; tighten quality copy to owner text only.

**Files:** `website.css`, `layout.blade.php`, `product-categories.blade.php`, `gallery.blade.php`, quote/contact controllers, `config/website.php` (no credential values).

### Phase 8 — Security hardening

Dependencies: can parallel most phases.

- Admin-only settings.  
- Restrict or remove factory-store import.  
- Last-admin guard.  
- Unique lot indexes (additive).  
- Idempotency TTL.  
- Hide `X-Powered-By`; add HSTS on the host. Confirm `APP_DEBUG=false` on test/production.

**Files:** `UpdateCompanySettingsRequest.php` / routes, `FactoryLocalStorageImportController.php`, `UserController.php`, new migration for unique lots, `PreventDuplicateMutations.php`, hosting config (not in git).

---

## 9. Files that would change in each phase

| Phase | Exact files (expected) |
| --- | --- |
| **1** | `app/Services/Mis/DashboardService.php`, `resources/js/components/dashboard/DashboardScreen.tsx`, `resources/js/lib/navigation.ts`, `tests/Feature/Dashboard/DashboardMetricsTest.php` |
| **2** | `app/Services/Mis/Sales/PaymentPostingService.php`, `app/Services/Mis/Sales/PaymentService.php`, `app/Services/Mis/PlasticReceiptPostingService.php`, `app/Services/Mis/Dana/DanaPurchasePostingService.php`, `app/Http/Controllers/People/PersonKhataController.php`, `app/Services/Mis/People/KhataTransactionService.php`, `resources/js/components/people/PeopleKhataMysql.tsx`, new tests under `tests/Feature/Sales` and `tests/Feature/People` |
| **3** | `routes/web.php`, `app/Http/Controllers/Mis/QuickMasterDataController.php`, new `app/Http/Requests/Mis/QuickStore*.php`, `resources/js/components/bags/BagProductionFormMysql.tsx`, `resources/js/components/sales/PaymentFormMysql.tsx`, `OrderFormMysql.tsx`, `InvoiceFormMysql.tsx`, `resources/js/components/masters/*`, `resources/js/lib/navigation.ts` |
| **4** | Additive migration, `app/Models/Mis/Expense.php`, `StoreExpenseRequest.php`, `ExpenseService.php`, `ExpensePostingService.php`, `ExpensesMysql.tsx`, `ProfitLossService.php`, `tests/Feature/People` |
| **5** | `BagProductionService.php`, `BagProductionValidation.php`, `BagProductionFormMysql.tsx`, `tests/Feature/Bags/BagProductionTest.php` |
| **6** | `DashboardService.php`, `DashboardScreen.tsx`, `FactoryReportController.php`, `resources/js/reports/mysqlFactory.ts`, `resources/js/lib/reportDownload.ts`, `PurchasesHubController.php` |
| **7** | `resources/css/website.css`, `resources/views/website/*.blade.php`, `app/Http/Controllers/Website/QuoteRequestController.php`, `ContactEnquiryController.php`, optional quotes table migration |
| **8** | `UpdateCompanySettingsRequest.php` or `routes/web.php`, `FactoryLocalStorageImportController.php`, `UserController.php`, `PreventDuplicateMutations.php`, additive unique-index migration, `SecurityHeaders.php` (optional HSTS only if app-level) |

---

## 10. What this audit did not do

- Did not log into the MIS on `test.shopledgerapp.com`.  
- Did not post or cancel documents.  
- Did not read `.env` or record secrets.  
- Did not re-run PHPUnit in this pass (existing tests were read, not executed).  
- Did not treat older “page shell only” docs as current.

---

## 11. Recommendation

Approve **Phase 1 + Phase 2** first. Those make the owner’s daily numbers trustworthy without changing how KG is produced.

Hold **Phase 5 (finished KG formula)** and **Phase 4 (expense khata)** until the four Phase 0 questions are answered.

After that, Phase 3 (Add +) and Phase 7 (website contact/photos/nav) make the product presentable to the factory owner.

**Waiting for approval before any implementation.**
