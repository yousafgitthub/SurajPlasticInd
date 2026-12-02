# Application audit — New Suraj Plastic Industry MIS

Read-only inspection of `SurajPlasticInd` (Laravel 13 + Inertia + React). Status labels reflect code inspection, not a live production database profile.

## Architecture

Single-factory MIS. Authenticated web routes render Inertia pages. Posted documents write `mis_stock_lots`, `mis_stock_movements`, and `mis_khata_entries` inside database transactions. There is no public REST API (`routes/api.php` is absent). Health check: `GET /up`.

| Layer | Location |
| --- | --- |
| HTTP | `routes/web.php`, `routes/auth.php`, `app/Http/Controllers` |
| Domain | `app/Services/Mis/**` posting and validation services |
| Persistence | `app/Models/Mis/**`, migrations `2026_11_27_100000`–`120000` |
| UI | `resources/js` Inertia pages |

Roles on `users`: `admin` and `staff` (`App\Enums\UserRole`). Admin routes use middleware `admin`. All other business routes require `auth`, `active`, and `bootstrapped`. This is one shared factory ledger, not per-customer tenancy.

## Module inventory

| Module | Server persistence | Notes |
| --- | --- | --- |
| Auth, setup, password reset | Yes | Rate limit 5 attempts / email+IP |
| Dashboard | Yes | `DashboardService` aggregates posted rows |
| Plastic receiving, sorting, raw stock | Yes | Posting services + feature tests |
| Dana purchase, production, inventory | Yes | Feature tests |
| Bag production, finished stock | Yes | Feature tests |
| Sales orders, invoices, payments | Yes | Totals recomputed server-side (`SalesMoney` / `MisMath::lineAmount`) |
| People + khata list | Yes | Balance N+1 found (see below) |
| Admin users, categories, colors | Yes | Admin middleware |
| Expenses, waste register, operators, payroll, most `/reports/*` | **Page shell only** | `PageController` renders Inertia with query props. No posting controllers. |

## Database relationships (core)

- `mis_people` 1—N `mis_person_roles`, documents (`person_id`), `mis_khata_entries`
- Receipts / purchases / invoices 1—N lines
- `mis_stock_lots` 1—N `mis_stock_movements` (`lot_id`)
- Documents referenced by `reference_type` + `reference_id` on movements and khata (string ids, indexed)

Indexes already exist for status+date, person_id, document numbers, stock kind, and khata `(person_id, entry_date)`. No additional index is justified until a measured slow query appears. Khata list aggregation uses the existing `person_id` index.

## Performance

| Finding | Evidence | Status |
| --- | --- | --- |
| Khata list N+1 | `PersonKhataController` ran one `SUM` per person inside `through()` | Confirmed in code |
| Document lists | Receipt, invoice, purchase, payment, production paginate with `with()` and column lists | No row-level N+1 found |
| Receipt list loaded unused `lines` | `PlasticReceiptService::paginate` eager-loaded lines never mapped | Extra query per page |
| Dashboard | Multiple aggregate queries, not per-row loops | Acceptable; not cached (avoids stale stock) |
| Sales posting | One locked lot query per invoice line | Correct for stock integrity; not a listing N+1 |

## Security

| Area | Result |
| --- | --- |
| Password hashing | `password` cast `hashed` |
| Login throttle | 5 failures then lockout message |
| Inactive users | Logged out on attempt |
| Setup | 404 after first admin |
| CSRF | Laravel web middleware (session stack) |
| SQL | Eloquent / query builder bindings; sort column allow-list on receipts |
| Invoice totals | Server recomputes line amount from qty × rate; client total is not stored as-is |
| IDOR across customers | Not applicable: one factory, all active users share the ledger |
| Staff vs admin | Admin UI gated by `EnsureUserIsAdmin` |
| Security headers | Not set before this audit |
| Expenses / reports | UI routes do not enforce a separate financial permission beyond login |
| File upload | No user file-upload endpoints found in controllers |
| CORS | No API surface |

## Business logic risks

- Posted stock and khata changes go through posting services with `DB::transaction` and `lockForUpdate` on the document.
- Duplicate post is blocked when movements already exist for the reference.
- Cancel paths reverse movements (inspected on sales invoices).
- Modules still rendered only by `PageController` (expenses, waste register, payroll, report pages) do not participate in MySQL posting. Dashboard expense totals read `mis_expenses` if rows exist; the expenses screen itself is not a server workflow.
- Financial values on invoices are derived in `SalesInvoiceService::normalizeLines` / `totals`.

## Validation gaps

- Form requests exist for receipts, sorting, dana, bags, sales, payments, and admin users.
- Placeholder pages have no server FormRequest because they have no write endpoints.

## Test coverage (before this pass)

Feature tests: auth, receipts, sorting, dana purchase/production, bag production, sales invoices, dashboard metrics, admin users and master data. No dedicated khata balance or security-header tests. No browser E2E suite in the repo.

## Recommended fixes (applied only where safe)

1. Replace per-person khata balance queries with one grouped subquery.
2. Drop unused receipt-line eager load on the list.
3. Add baseline security headers on web responses.
4. Add tests for khata query count and staff admin denial.

Items left documented rather than rewritten: report/expense server workflows, dashboard query caching, extra composite indexes without EXPLAIN evidence.
