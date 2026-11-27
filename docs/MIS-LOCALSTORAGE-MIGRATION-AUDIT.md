# MIS localStorage → MySQL migration audit

**Project:** `D:\laragon\www\SurajPlasticInd`  
**Audit date:** 2026-11-27  
**Auditor:** migration agent (read-only code review + status cross-check)

This document satisfies **Phase 1** of the full migration prompt. Implementation must follow the dependency order below; **no module is complete** until MySQL posting, Inertia data flow, and tests pass.

---

## 1. localStorage and FactoryStore dependencies

| Location | Key / symbol | Purpose | Class |
|----------|----------------|---------|--------|
| `resources/js/store/FactoryStore.tsx` | `suraj-plastic.factory.v6` | Read/write entire `FactoryState` JSON on every state change | **Business data — remove after cutover** |
| `resources/js/components/shell/shell-context.tsx` | `suraj.sidebar.collapsed` | Sidebar collapsed preference | **UI preference — keep** |
| `src/store/FactoryStore.tsx` | same as above | Legacy Next copy | Remove with `src/` archive |
| `resources/js/components/**` (40+ pages) | `useFactoryStore()` | CRUD, lists, reports, dashboard aggregates | **Business data — migrate per module** |
| `resources/js/components/reports/reportPanels.tsx` | FactoryStore selectors | Report datasets | **Business data** |
| `resources/js/components/dashboard/Dashboard.tsx` (if exists) | demo/FactoryStore | Dashboard cards | **Business data** |
| `app/Console/Commands/ImportFactoryStoreCommand.php` | — | Stub only | **To implement (Phase 5)** |

**No `sessionStorage` business usage found** in `resources/js/`.

**Provider:** `AppShell` wraps all authenticated pages in `FactoryStoreProvider` — must remain until last module is migrated, then shrink to UI-only or remove.

---

## 2. FactoryState inventory (schema v6)

Source: `resources/js/factory/state.ts`, `FactoryStore.tsx`, domain `types.ts` files.

| Slice | State arrays | Posting entry points (FactoryStore) |
|-------|----------------|--------------------------------------|
| Raw plastic | `people`, `categories`, `receipts`, `sortings`, `lots`, `movements`, `khata`, `counters` | `applyReceiptPost`, `applySortingPost`, reverses, cancel guards |
| Dana | `danaCategories`, `halls`, `machines`, `danaBatches`, `danaLots`, `danaPurchases`, … | `@/dana/ops` apply/reverse production & purchase |
| Bags | `bagProducts`, `bagBatches`, `finishedLots` | `@/bags/ops` |
| Sales | `customerOrders`, `salesInvoices`, `paymentDocuments`, `financeLog` | `@/sales/ops` |
| Payroll | `machineOperators`, `thekaEntries`, `payrollDocuments`, `expenseCategories`, `expenses` | `@/payroll/ops` |

Masters in seed (`createInitialFactoryState`) must map to `mis_*` master tables (partially seeded via `MisMasterDataSeeder` only for material categories).

---

## 3. Laravel backend inventory (2026-11-27)

### Migrations (existing — do not duplicate)

| Migration | Tables |
|-----------|--------|
| `2026_11_27_100000_create_mis_foundation_tables.php` | people, person_roles, material_categories, halls, machines, bag_products, dana_categories, expense_categories, waste_types, document_counters |
| `2026_11_27_100001_create_mis_stock_and_khata_tables.php` | stock_lots, stock_movements, khata_entries |
| `2026_11_27_100002_create_mis_plastic_receipt_tables.php` | plastic_receipts, plastic_receipt_lines |

### Models

`Person`, `PersonRole`, `MaterialCategory`, `PlasticReceipt`, `PlasticReceiptLine`, `StockLot`, `StockMovement`, `KhataEntry` — **no models yet** for sorting, dana, sales, payroll documents.

### Services / controllers (business)

| Module | Status |
|--------|--------|
| Raw plastic receiving | **Complete** — `PlasticReceiptController`, `PlasticReceiptService`, `PlasticReceiptPostingService`, tests |
| All other modules | **Missing** — routes use `PageController` + FactoryStore UI |

### Auth / admin

Laravel sessions, `admin`/`staff`, `/admin/users` — **complete**, tested.

---

## 4. Migration matrix

Status key: **Complete** = MySQL + Inertia + posting tests; **Partial** = some backend or UI; **Missing** = FactoryStore only; **N/A** = placeholder UI.

| Module | DB tables needed | Posting service (reference) | Backend | Inertia UI | Tests | Status |
|--------|------------------|----------------------------|---------|------------|-------|--------|
| **People & roles** | `mis_people`, `mis_person_roles` (exist) | n/a (master) | Partial (receipt inline create only) | FactoryStore `PeopleKhataPage`, `PersonPicker` | None | **Partial** |
| **Material masters** | `mis_material_categories` | n/a | Seeder only | FactoryStore categories | None | **Partial** |
| **Halls / machines** | `mis_halls`, `mis_machines` | n/a | Schema only | FactoryStore | None | **Missing** |
| **Raw plastic receiving** | receipts + lines | `applyReceiptPost` | **Done** | **Receiving*Mysql** | 14 tests | **Complete** |
| **Plastic sorting** | `mis_sorting_batches`, output lines | `applySortingPost` | **Done** | `SortingPageMysql` | 3 tests | **Complete** |
| **Raw plastic stock** | stock_lots/movements (exist) | aggregation | **Done** | `StockPageMysql` | — | **Complete** (listing) |
| **Dana production** | batches, inputs, outputs, wastes, dana lots | `dana/ops` | **Done** | `Production*Mysql` | Yes | **Complete** |
| **Dana purchase** | purchases, lines | `dana/ops` | **Done** | `Purchase*Mysql` | Yes | **Complete** |
| **Dana inventory** | dana lots (stock_kind) | movements | **Done** | `InventoryPageMysql` | Yes | **Complete** |
| **Waste** | waste register, waste lots | Phase 06 TBD | Missing | Placeholder | None | **Missing** (rules open) |
| **Bag production** | batches, inputs | `bags/ops` | Missing | FactoryStore | None | **Missing** |
| **Finished goods** | finished lots | bag ops | Missing | FactoryStore | None | **Missing** |
| **Customer orders** | orders, lines | sales (draft) | Missing | FactoryStore | None | **Missing** |
| **Sales invoices** | invoices, lines | `applySalesInvoicePost` | Missing | FactoryStore | None | **Missing** |
| **Payments** | payment_docs, allocations | `applyPaymentDocumentPost` | Missing | FactoryStore | None | **Missing** |
| **Purchases hub** | links to dana purchase + receipts | — | Missing | FactoryStore | None | **Missing** |
| **People Khata** | `mis_khata_entries` | per-document posts | Read/list balances | `PeopleKhataMysql` | — | **Partial** (no person CRUD UI) |
| **Operators** | operators table TBD | n/a | Missing | FactoryStore | None | **Missing** |
| **Theka** | theka_entries | `applyThekaApproval` | Missing | FactoryStore | None | **Missing** |
| **Payroll** | payroll docs + lines | `applyPayrollPost` | Missing | FactoryStore | None | **Missing** |
| **Expenses** | expenses | `applyExpensePost` | Missing | FactoryStore | None | **Missing** |
| **Reports (11)** | SQL aggregations | — | Missing | `reportPanels` + FactoryStore | None | **Missing** |
| **Dashboard** | SQL aggregates | — | **Done** | `DashboardScreen` MySQL | Yes | **Complete** (reports still pending) |
| **Administration** | `users` | n/a | **Done** (users) | Inertia | Yes | **Partial** (no app settings) |
| **Settings** | TBD | n/a | Missing | Static page | None | **Missing** |

### Additional entities found in code (not in user table)

| Entity | FactoryState field | Notes |
|--------|-------------------|--------|
| Document counters | `counters.*` | MySQL: `mis_document_counters` |
| Finance log | `financeLog` | Audit trail for sales/payroll — needs `mis_finance_log` or derive from khata |
| Dana lots vs raw lots | `danaLots` vs `lots` | Single `mis_stock_lots.stock_kind` discriminator |
| Finished lots | `finishedLots` | `stock_kind = finished` + `product_id` |

---

## 5. Missing schema (planned migrations — additive only)

Do not run until designed; extend existing tables where noted.

| Priority | Migration purpose |
|----------|-------------------|
| ~~P0~~ | `mis_sorting_batches`, `mis_sorting_output_lines` — **added** `2026_11_27_100003` |
| P1 | `mis_dana_production_batches` (+ lines), `mis_dana_purchases` (+ lines) |
| P2 | `mis_bag_production_batches` (+ lines) |
| P3 | `mis_customer_orders`, `mis_sales_invoices`, `mis_payment_documents`, allocation tables |
| P4 | `mis_machine_operators`, `mis_theka_entries`, `mis_payroll_documents`, `mis_expenses` |
| P5 | `mis_waste_records` (after Phase 06 decisions) |
| P6 | `mis_factory_imports` (checksum, imported_at, user_id) for idempotent import |
| P7 | Optional `legacy_id` backfill indexes — already on many tables |

**FK strategy:** Document headers use `status` enum; lines cascade on delete only for drafts; posted documents cancel via reversal, not hard delete.

---

## 6. Posting / validation parity checklist

Each server service must mirror the referenced FactoryStore or `*/ops.ts` function:

| Operation | JS reference | PHP status |
|-----------|--------------|------------|
| Receipt post/cancel | `applyReceiptPost`, `reverseReceiptPost`, `cancelReceipt` | **Implemented** |
| Sorting post/cancel | `applySortingPost`, `reverseSortingPost`, `cancelSorting` | **This session** |
| Dana production | `dana/ops` | **Implemented** |
| Dana purchase | `dana/ops` | **Implemented** |
| Bag production | `bags/ops` | Missing |
| Sales invoice / payment | `sales/ops` | Missing |
| Payroll / expense / theka | `payroll/ops` | Missing |

**Unresolved (documented — do not guess):**

1. **Waste** — link vs duplicate from Dana/bag batches (`PHASE-06-WASTE-MANAGEMENT.md`).
2. **Khata cancel** — deletes linked rows (matches JS); no reversal entry type unless product owner requests audit reversals.
3. **Receipt cancel** — JS blocks linked sorting/Dana; PHP must check `mis_sorting_batches` and dana inputs once those tables exist.
4. **financeLog** — separate table vs derived reports from khata + documents.
5. **Import** — order: masters → people → receipts (posted state) → movements/khata replay vs trust stored balances.

---

## 7. Frontend migration map

| Route prefix | Current component | Target data source |
|--------------|-------------------|-------------------|
| `/raw-material/receiving` | `Receiving*Mysql` | **MySQL** |
| `/raw-material/sorting` | `SortingPage` + FactoryStore | MySQL (in progress) |
| `/raw-material/stock` | `StockPage` + FactoryStore | MySQL (in progress) |
| `/dana/production`, `/dana/purchases`, `/dana/inventory` | `*Mysql` | **MySQL** |
| `/bags/*`, `/sales/*`, `/purchases` | `*Page` + FactoryStore | MySQL pending |
| `/people/*` | FactoryStore + Khata MySQL read | MySQL pending |
| `/reports/*` | `reportPanels` + FactoryStore | MySQL pending |
| `/` Dashboard | `DashboardService` | **MySQL** |

**PersonPicker:** Still reads FactoryStore; replace with server `people` prop or shared Inertia partial.

---

## 8. Import / export (Phase 5 — not started)

| Requirement | Status |
|-------------|--------|
| JSON export download in UI | Missing |
| `suraj:import-factory {file} --dry-run` | Stub command only |
| `legacy_id` mapping | Columns exist on many tables |
| Duplicate import detection | Design: `mis_factory_imports.checksum` |
| Transactional chunk import | Not implemented |

---

## 9. Removal gate (Phase 6)

FactoryStore and `suraj-plastic.factory.v6` may be removed only when:

- [ ] Every row in section 4 is **Complete**
- [ ] Import validated on real exports
- [ ] Grep shows zero business reads of `useFactoryStore` in `resources/js/components` (except optional dev tools)
- [ ] Dashboard + all reports query SQL
- [ ] Full test suite green

---

## 10. Execution order (locked)

1. People, roles, masters, Khata read APIs  
2. Raw plastic receiving (**done**)  
3. Plastic sorting + raw stock listing  
4. Dana production → purchase → inventory  
5. Waste (after rule sign-off)  
6. Bag production + finished stock  
7. Sales + payments + purchases hub  
8. Operators, theka, payroll, expenses  
9. Reports + dashboard  
10. Import tool + export UI  
11. Remove FactoryStore persistence  

---

## 11. Next actions (implementation)

1. Add sorting schema + posting service + controller + Inertia `SortingPageMysql`.  
2. Add raw stock list controller + `StockPageMysql`.  
3. Add `PersonController` + Khata balance aggregation for `/people/khata`.  
4. Extend receipt **cancel** to block when active sortings reference receipt.  
5. Feature tests for sorting + stock.  
6. Update `docs/FULL-STACK-IMPLEMENTATION-STATUS.md` after verification.

**Full migration acceptance:** not met — see executive summary in `FULL-STACK-IMPLEMENTATION-STATUS.md`.