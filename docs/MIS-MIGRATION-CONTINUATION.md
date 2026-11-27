# MIS MySQL migration — continuation checkpoint

**Updated:** 2026-11-27  
**Reality:** Full acceptance criteria from the “complete entire MIS” prompt are **not yet met**. This file is the handoff for the next session so work continues without re-auditing completed modules.

## Completed (verified with tests where noted)

| Area | Status |
|------|--------|
| Auth + admin users | Done |
| Schema foundation + sorting + dana/bag/sales/payroll **tables** | Migrations `100000`–`100006` |
| Master seeder (halls, machines, dana, bags) | `MisMasterDataSeeder` |
| Raw plastic receiving / sorting / stock list | Done + tests |
| People Khata read + person POST/PUT API | Partial UI |
| **Dashboard** | MySQL-only via `DashboardService`. Sample `demoDashboard.ts` is no longer used. Empty DB shows zeros and empty states. Tests in `tests/Feature/Dashboard/DashboardMetricsTest.php`. |
| **Login / auth shell** | Industrial split layout. Auth behaviour unchanged. |
| **Dana production** | Controllers, Form Request, list/form/detail Inertia, post/cancel, tests |
| **Dana purchase + inventory** | Controllers, Form Request, list/form/detail, inventory listing, post/cancel + khata, tests |
| Receipt cancel vs sorting | Done |
| **Bag production + finished stock** | `BagProductionPostingService` consumes Dana (`bag_out`), find-or-create finished lot by `product_id`, `production_in`. Waste/unaccounted stay on the batch only. Cancel reverses; blocked if finished goods already sold. Inertia Mysql list/form/detail + finished stock. Tests in `tests/Feature/Bags/BagProductionTest.php`. |
| **Sales orders** | Commercial only — posting does **not** move stock. Cancel blocked if linked invoices exist. |
| **Sales invoices** | Consume finished lots (`sale_out` / `sold_kg`), khata receivable + optional receipt on the invoice. Duplicate-post prevented. Cancel reverses stock/khata; blocked if payment allocations exist. |
| **Payments** | One khata row per posted document (`payment_doc`). Allocations update invoice received/outstanding, plastic receipt paid, Dana purchase paid. Cancel restores outstanding. |

**PHPUnit:** 80 passed. `npm run typecheck` passed. `npm run build` passed.  
Run `php artisan migrate` on the **dev** DB (additive only — not fresh) before using new screens.

## Confirmed bag / sales rules (do not reinvent)

- Bag post: consume Dana lots, add `finishedKg` to one finished lot per product. Waste and unaccounted stay on the batch. No waste stock lot.
- Invoice post: finished stock by `product_id`; movements `reference_type=sale`; khata `reference_type=sales_invoice`.
- Orders do not reserve stock.
- Payments: exactly one khata row; allocations optional.

## In progress / still FactoryStore

- Payroll / operators / Theka / expenses — **not implemented** in PHP yet.
- Reports — still FactoryStore.
- Waste — placeholder; Phase 06 rules unresolved.
- People Khata full CRUD UI — partial.
- `suraj:import-factory` — still stub; `mis_factory_imports` table exists.
- **FactoryStore** — still required for payroll, expenses, reports, remaining people screens. Browser business data has **not** been deleted.

## Exact next task (do not restart completed items)

**Payroll and operator earnings — start here:**

1. Machine operators CRUD on `mis_machine_operators` (person must have `worker` role; hall + machine; `per_kg_rate`).
2. `ThekaPostingService` reproducing `applyThekaApproval` / `reverseThekaApproval` in `resources/js/payroll/ops.ts`:
   - Approve → one worker **payable** khata (`reference_type=theka`). Never post twice for the same entry.
   - One Dana batch cannot be linked to two non-cancelled Theka rows.
   - Theka already on payroll cannot be edited; cancel payroll first.
3. Payroll documents (`PR`): lines from **approved unpaid** Theka only; advances/deductions on the document (not a second wage calc); post writes one **payment** khata if `paid_amount > 0`; marks included Theka `paid` when fully settled.
4. Expenses (`EX`) + `mis_finance_log` `expense_out` (not khata unless FactoryStore does — it uses financeLog only).
5. Then: dashboard/report SQL, FactoryStore export/import, reconciliation, remove FactoryStore.

Inspect `resources/js/payroll/ops.ts`, `FactoryStore.saveTheka` / `savePayroll` / `saveExpense`, and existing models `MachineOperator`, `ThekaEntry`, `PayrollDocument`, `Expense`. Do not invent yield or wage formulas — use `productionKg × ratePerKg` already in `payroll/utils.ts`.

## Commands

```powershell
$env:Path = "D:\laragon\bin\php\php-8.3.16-Win32-vs16-x64;" + $env:Path
cd D:\laragon\www\SurajPlasticInd
php artisan migrate
php artisan db:seed --class=MisMasterDataSeeder
php artisan test
npm run typecheck
npm run build
```

## Acceptance criteria

See `docs/MIS-LOCALSTORAGE-MIGRATION-AUDIT.md` section 9 (removal gate). Full-application criteria are **not** satisfied until FactoryStore is removed and import verified.
