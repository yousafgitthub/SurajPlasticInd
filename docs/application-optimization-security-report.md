# Optimization and security report

Date: 2026-12-02. Scope: `SurajPlasticInd` (New Suraj Plastic Industry MIS). Production host `shopledgerapp.com` and test host `test.shopledgerapp.com` were not migrated or written by this pass.

## 1. Audit

See `docs/application-audit-report.md`. The app is a single-factory Laravel + Inertia MIS. Posted stock and khata changes go through transactional posting services. There is no public API.

## 2. Performance issues

| Finding | Status |
| --- | --- |
| Khata page ran one balance `SUM` per person (N+1) | **FIXED** — one grouped subquery joined to `mis_people`, plus the paginator count query |
| Plastic receipt list eager-loaded `lines` that the list row never used | **FIXED** — relation removed from the list query |
| Dashboard uses separate aggregate queries, not per-row queries | **VERIFIED – NO ISSUE** for N+1. Not cached, so posted totals stay current |
| Extra indexes | **NEEDS ATTENTION** — existing indexes match `person_id`, status+date, and reference lookups. No new index added without a measured slow query |

Measured evidence for the khata fix: `PersonKhataBalanceTest` creates 3 people with 2 entries each and asserts at most 2 `mis_khata_entries` reads (aggregate + count), with each balance equal to 60.

## 3. Security

| Finding | Status |
| --- | --- |
| Login rate limit (5 / email+IP), hashed passwords, inactive-user rejection, setup closed after first admin | **VERIFIED – NO ISSUE** (existing tests) |
| Staff blocked from `/admin/users` (403); admin allowed | **FIXED** coverage — assertion added; middleware already enforced it |
| Web responses had no `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, or `Permissions-Policy` | **FIXED** — `SecurityHeaders` middleware |
| Invoice line amounts recomputed on the server from qty × rate | **VERIFIED – NO ISSUE** (`SalesInvoiceService` normalize/totals) |
| CSRF on web routes | **VERIFIED – NO ISSUE** in the app. Tests were returning 419 only because `bootstrap/cache/config.php` forced `APP_ENV=local` |
| Composer lockfile advisories | **VERIFIED – NO ISSUE** — `composer audit --locked` reported no advisories |
| `npm audit` | **NEEDS ATTENTION** — 2 advisories in the legacy `next` PostCSS tree (1 high, 1 critical). `npm audit fix --force` would install Next 16, which is outside the Laravel + Vite app, so it was not applied |
| Expenses, waste register, payroll, and most report screens | **NEEDS ATTENTION** — `PageController` renders the page only. They are not server-posted workflows, so they cannot be hardened as financial APIs until those writes exist |
| Per-customer IDOR | **VERIFIED – NO ISSUE** as a tenancy bug. All active users share one factory ledger by design |

## 4. Business logic

Existing feature tests cover receipt post/cancel, sorting movements, dana purchase and production, bag production, sales invoice stock and khata, payment allocation, and duplicate post rejection. After the test runner was pointed at SQLite memory, **95 tests / 556 assertions passed**.

No calculation formula was changed.

## 5. Modules not end-to-end on MySQL

Browser walkthroughs of the live test site were not repeated in this pass. Workflows that only exist as Inertia shells (expenses, operators, payroll, report pages) cannot be posted through the server, so they are **BLOCKED** as MySQL end-to-end cases.

## 6. Test harness fix

`php artisan test` was loading `bootstrap/cache/config.php` (`APP_ENV=local`, MySQL database `surajplasticind`). CSRF then applied, and `RefreshDatabase` used that MySQL database.

`phpunit.xml` now forces `APP_ENV=testing`, `APP_CONFIG_CACHE` to a file that is not the local config cache, SQLite `:memory:`, array cache, and array sessions.

## 7. Local database incident

The first full PHPUnit run, before that harness fix, executed `RefreshDatabase` against the **local Laragon database `surajplasticind` on 127.0.0.1**. A follow-up count showed `users=0`, `receipts=0`, `people=0`. There is no SQL dump in the repository to restore it.

This did **not** run against `shopoqze_suraj_test` or production. Local factory data on this PC needs to be restored from your own backup or re-entered. `bootstrap/cache/config.php` was left in place so the local app configuration is unchanged.

## 8. Files changed

| File | Why |
| --- | --- |
| `app/Http/Controllers/People/PersonKhataController.php` | Remove per-person balance queries |
| `app/Services/Mis/PlasticReceiptService.php` | Stop loading unused receipt lines on the list |
| `app/Http/Middleware/SecurityHeaders.php` | Baseline browser headers |
| `bootstrap/app.php` | Register the header middleware |
| `tests/Feature/People/PersonKhataBalanceTest.php` | Query-count, balance, admin 403, headers |
| `phpunit.xml` | Keep PHPUnit off the cached local MySQL config |
| `docs/application-audit-report.md` | Phase 1 findings |
| `docs/application-optimization-security-report.md` | This report |

## 9. Remaining risks

- Restore local `surajplasticind` data from backup.
- Report, expense, waste-register, and payroll screens are not server transactions.
- Dashboard query time was not timed with `EXPLAIN` on the test server.
- Frontend production build was not re-run; these changes are PHP-only.
