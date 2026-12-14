# Production database cleanup — New Suraj Plastic

**Status:** Read-only audit complete. **No rows have been deleted.**  
**Date:** 10 December 2026  
**Database:** `shopoqze_suraj_test` on hosting MySQL `127.0.0.1` (cPanel user `shopoqze`)  
**App:** `/home/shopoqze/repos/surajplasticind-test` (`APP_URL=https://app.newsurajplastic.com`, `APP_ENV=staging`)

This database is the live MIS database. It was originally named for the test host. **Do not drop, wipe, truncate, or recreate it.**

---

## 0. What this phase will not do until you approve

- No `DELETE` / `UPDATE` of business rows.
- No `DROP DATABASE` / `DROP TABLE` / `TRUNCATE`.
- No `migrate:fresh`, `migrate:refresh`, `migrate:reset`, `migrate:rollback`, or `db:wipe`.
- No change to `users` (including the admin password hash).
- No schema change.
- No auto-increment reset.

A filesystem dump was taken so a later approved cleanup can be reversed. Taking that dump did not change any rows.

---

## 1. Backup (taken, not restored)

| Item | Path |
| --- | --- |
| SQL dump | `/home/shopoqze/backups/shopoqze_suraj_test-2026-12-10-pre-cleanup.sql` (314 828 bytes, mode `600`) |
| Compressed | `/home/shopoqze/backups/shopoqze_suraj_test-2026-12-10-pre-cleanup.sql.gz` (60 849 bytes, mode `600`) |

Checks already done on the dump file (not a restore onto production):

- `mysqldump` exit code 0, footer `Dump completed on 2026-12-10  2:35:48`
- 55 `CREATE TABLE` statements
- Contains `CREATE TABLE \`users\`` and `INSERT INTO \`users\``

**Documented restore (only if a later cleanup must be undone).** Run from SSH as `shopoqze`. This overwrites the live schema/data in `shopoqze_suraj_test` and must not be used except for emergency rollback after an approved cleanup:

```bash
cd /home/shopoqze
gunzip -kc backups/shopoqze_suraj_test-2026-12-10-pre-cleanup.sql.gz \
  | mysql --batch shopoqze_suraj_test
```

Credentials come from the server `.env` (`DB_USERNAME` / `DB_PASSWORD`). Do not put them in git.

A restore drill that creates a second database was **not** run (this project forbids `DROP DATABASE`). Integrity of the dump was checked by file content instead.

---

## 2. Authentication model (must preserve)

There is **no** Spatie roles/permissions schema. Login is Laravel `users` plus a `role` column (`admin` / `staff`) and `is_active`.

| Table | Rows | Role |
| --- | ---: | --- |
| `users` | 1 | **A — never delete** |
| `password_reset_tokens` | 0 | **A — never delete** (empty; required for forgot-password) |
| `sessions` | 501 | **B** — session blobs, not credentials (see below) |
| `cache` / `cache_locks` | 0 | Operational |
| `jobs` / `job_batches` / `failed_jobs` | 0 | Operational |
| `migrations` | 23 | **A — never delete** |

Live admin account (password hash not shown, not modified):

| id | name | email | role | is_active | created_at |
| --- | --- | --- | --- | --- | --- |
| 1 | New Suraj Plastic | `suraj@email.com` | admin | yes | 2026-12-01 18:30:23 |

`created_by` on operational documents points at this user (`ON DELETE SET NULL`). Deleting the user is forbidden even if that FK would allow it.

---

## 3. Table inventory (exact counts, 10 Dec 2026)

### 3.1 Laravel / hosting

| Table | Count | Purpose |
| --- | ---: | --- |
| `users` | 1 | MIS login |
| `password_reset_tokens` | 0 | Password reset |
| `sessions` | 501 | Database-backed HTTP sessions |
| `migrations` | 23 | Laravel migration history |
| `cache` | 0 | Cache store |
| `cache_locks` | 0 | Cache locks |
| `jobs` | 0 | Queue |
| `job_batches` | 0 | Queue batches |
| `failed_jobs` | 0 | Failed jobs |

### 3.2 Settings and masters

| Table | Count | Purpose |
| --- | ---: | --- |
| `mis_app_settings` | 7 | Company name, address, phone, WhatsApp, hours, receipt language |
| `mis_halls` | 1 | Production hall |
| `mis_machines` | 0 | Machines |
| `mis_machine_operators` | 0 | Operator–machine link |
| `mis_bag_products` | 0 | Finished bag products |
| `mis_material_categories` | 2 | Raw plastic types |
| `mis_material_colors` | 7 | Colour catalogue (seeder `legacy_id` `color_*`) |
| `mis_dana_categories` | 2 | Dana types |
| `mis_expense_categories` | 6 | Expense catalogue (seeder `legacy_id` `exp_*`) |
| `mis_waste_types` | 0 | Waste types |
| `mis_cash_accounts` | 2 | Factory Cash, Bank Account |
| `mis_document_counters` | 5 | Next document numbers |

### 3.3 People

| Table | Count | Purpose |
| --- | ---: | --- |
| `mis_people` | 13 | Customers, suppliers, workers |
| `mis_person_roles` | 14 | Roles on people (`raw_supplier`, `dana_supplier`, `customer`, `worker`) |

### 3.4 Operational documents (posted unless noted)

| Table | Count | Status |
| --- | ---: | --- |
| `mis_plastic_receipts` | 3 | all posted |
| `mis_plastic_receipt_lines` | 3 | lines for those receipts |
| `mis_dana_purchases` | 1 | posted |
| `mis_dana_purchase_lines` | 1 | |
| `mis_dana_production_batches` | 1 | posted |
| `mis_dana_production_inputs` | 1 | consumed 100 kg raw lot 1 |
| `mis_dana_production_outputs` | 1 | produced 100 kg dana lot 5 |
| `mis_dana_production_wastes` | 0 | |
| `mis_bag_production_batches` | 0 | |
| `mis_bag_production_inputs` | 0 | |
| `mis_sorting_batches` | 0 | |
| `mis_sorting_output_lines` | 0 | |
| `mis_sales_customer_orders` | 0 | |
| `mis_sales_customer_order_lines` | 0 | |
| `mis_sales_invoices` | 0 | |
| `mis_sales_invoice_lines` | 0 | |
| `mis_payment_documents` | 0 | |
| `mis_payment_allocations` | 0 | |
| `mis_expenses` | 1 | **draft**, unpaid |
| `mis_payroll_documents` | 1 | posted; imported from browser localStorage |
| `mis_payroll_lines` | 0 | |
| `mis_theka_entries` | 0 | |
| `mis_waste_records` | 0 | |
| `mis_website_enquiries` | 0 | |
| `mis_daily_closings` | 0 | |
| `mis_daily_closing_audits` | 0 | |
| `mis_factory_imports` | 1 | localStorage payroll import checksum |
| `mis_idempotency_keys` | 11 | duplicate-submit guards |
| `mis_finance_log` | 0 | |

### 3.5 Stock and khata

| Table | Count | Notes |
| --- | ---: | --- |
| `mis_stock_lots` | 5 | 3 raw plastic + 2 dana; 4 with remaining kg, 1 empty (fully consumed) |
| `mis_stock_movements` | 6 | 3 receipt_in, 1 purchase_in, 1 production_out, 1 production_in |
| `mis_khata_entries` | 9 | 5 payable + 4 payment; no reversals |

Current stock (from lots):

| Kind | Lots | Available kg | Approx value (kg × avg_rate) |
| --- | ---: | ---: | ---: |
| raw_plastic | 3 | 200.000 | 20 000 |
| dana | 2 | 150.000 | 500 |

Khata sums (payables plus payments as stored; not a signed balance sheet):

| Person | Entries | Sum of stored amounts |
| --- | ---: | ---: |
| 1 abbas | 1 | 10 000 |
| 2 abbas khan | 2 | 950 |
| 5 ali | 2 | 20 000 |
| 6 ali | 2 | 11 000 |
| 13 Imran Operator | 2 | 30 000 |

---

## 4. People (every row)

| id | Name | Phone | Roles | Linked documents | Category |
| ---: | --- | --- | --- | --- | --- |
| 1 | abbas | 03469515058 | raw_supplier | RP-2026-0001 posted; khata; stock lot 1 | **C** |
| 2 | abbas khan | (empty) | dana_supplier | DX-2026-0001 posted; khata; stock lot 4 | **C** |
| 3 | swat | (empty) | dana_supplier | none | **C** |
| 4 | amir | 03190494969 | dana_supplier, worker | none | **C** |
| 5 | ali | 1234567890 | raw_supplier | RP-2026-0003 posted; khata; stock lot 3 | **C** (dummy phone, but posted stock) |
| 6 | ali | 1234567890 | raw_supplier | RP-2026-0002 posted; khata; stock lot 2 | **C** (duplicate of 5, created 2 seconds later) |
| 7 | abbas | 234567890 | customer | none | **B** |
| 8 | abbas | 234567890 | customer | none | **B** |
| 9 | abbas | 234567890 | customer | none | **B** |
| 10 | abbas | 234567890 | customer | none | **B** |
| 11 | abbas | 234567890 | customer | none | **B** |
| 12 | abbas | 234567890 | customer | none | **B** |
| 13 | Imran Operator | (empty) | worker | PR-2026-0001 posted (localStorage import); khata | **C** |

People **7–12** were created between `2026-12-05 17:27:12` and `17:27:16` with the same name and sequential dummy phone. That is a double-submit, not six real customers.

---

## 5. Operational documents (every row)

### Plastic receipts (all posted)

| id | Number | Date | Person | kg | Amount | Paid | Outstanding |
| ---: | --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | RP-2026-0001 | 2026-12-04 | 1 abbas | 100 | 10 000 | 0 | 10 000 |
| 2 | RP-2026-0002 | 2026-12-05 | 6 ali | 100 | 10 000 | 1 000 | 9 000 |
| 3 | RP-2026-0003 | 2026-12-05 | 5 ali | 100 | 10 000 | 10 000 | 0 |

Round 100 kg @ 100 / kg. **Category C** because they own live stock lots and khata.

### Dana purchase (posted)

| id | Number | Date | Person | kg | Amount | Paid | Outstanding |
| ---: | --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | DX-2026-0001 | 2026-12-05 | 2 abbas khan | 50 | 500 | 450 | 50 |

**Category C** (stock lot 4 + khata).

### Dana production (posted)

| id | Number | Date | Hall | Effect |
| ---: | --- | --- | --- | --- |
| 1 | DP-2026-0001 | 2026-12-07 | hall A (id 1) | Consumed 100 kg raw lot 1 (RP-2026-0001). Produced 100 kg dana lot 5 (crystal, avg_rate 0). |

**Category C.** Must be cancelled **before** receipt 1 if you later approve wiping trial stock.

### Payroll (posted, browser import)

| id | Number | Person | Period | Net | Paid | legacy_id |
| ---: | --- | --- | --- | ---: | ---: | --- |
| 1 | PR-2026-0001 | 13 Imran Operator | 2026-12-05 | 20 000 | 10 000 | `payroll_mxap0z2t_lffacp` |

`mis_factory_imports` id 1 notes `{"expenses":0,"payrolls":1}` from `localStorage:suraj-plastic.factory.v6`. **Category C** (khata + imported payroll).

### Expense (draft — not posted)

| id | Number | Date | Category | Amount | Status |
| ---: | --- | --- | ---: | --- | --- |
| 1 | EX-2026-0001 | 2026-12-08 | Kitchen (id 4) | 1 118 690 | draft, unpaid, empty description |

No stock or khata yet. Amount is large and unexplained. **Category C** (do not delete without your word).

---

## 6. Categories

### A — Must preserve

- Entire `users` row (id 1), including password hash, email, role, `is_active`.
- Empty `password_reset_tokens` table (structure + future tokens).
- `migrations`.
- `mis_app_settings` (company identity used on the public site and MIS). Phone `09876545678` looks like a placeholder; **do not change it in this cleanup**.
- Seeded catalogues still in use or required by the UI:
  - `mis_material_colors` (7 rows, `legacy_id` `color_*`)
  - `mis_expense_categories` (6 rows, `legacy_id` `exp_*`)
  - `mis_cash_accounts` (Factory Cash, Bank Account)
- `mis_document_counters` (do not reset `next_value` in this cleanup).
- Masters that are referenced by posted documents, until those documents are cancelled: halls, material categories, dana categories.

### B — Proposed for deletion now (no stock, khata, or login impact)

1. **People 7–12** and their `mis_person_roles` rows (duplicate dummy customers, zero documents).
2. **`sessions` rows** (501). This logs browsers out. It does **not** change the admin password. Next visit to `/login` is a fresh session.

Optional B (ask if you want them included):

3. `mis_idempotency_keys` (11 completed keys). Safe; only blocks exact replay of those request UUIDs.

### C — Needs your approval (not deleted in the proposed SQL)

Everything that is posted, or that might be a real contact:

- Receipts RP-2026-0001/0002/0003, dana purchase DX-2026-0001, dana production DP-2026-0001, payroll PR-2026-0001.
- All 5 stock lots and 6 stock movements.
- All 9 khata entries.
- People 1, 2, 3, 4, 5, 6, 13.
- Hall A, material categories, dana categories (while documents exist).
- Draft expense EX-2026-0001.
- Factory import checksum (prevents re-import of the same localStorage payroll).

If you later confirm **“the factory has not started real books; wipe trial transactions”**, the safe method is the app **cancel** services (reverse stock + khata, set `status = cancelled`), not a raw `DELETE` of posted rows. Cancel order:

1. `DanaProductionService::cancel(1)` — restores raw lot 1, empties produced dana lot 5.
2. `PlasticReceiptService::cancel(1)`, `cancel(2)`, `cancel(3)`.
3. `DanaPurchaseService::cancel(1)`.
4. `PayrollService::cancel(1)`.
5. Then a second approval to physically delete cancelled documents, empty orphan lots, and leftover people.

That Phase-2 script is **not** included below and will not run until you ask for it.

---

## 7. Foreign keys and dependencies

`information_schema` on this shared host returned no FK rows to the application user, so the graph below is from the Laravel migrations (the same constraints MySQL enforces).

```
users  <── created_by (SET NULL) ── documents, factory_imports, daily_closings
mis_people
  ├── mis_person_roles (CASCADE)
  ├── mis_plastic_receipts.person_id
  ├── mis_dana_purchases.person_id
  ├── mis_sales_* .person_id
  ├── mis_payment_documents.person_id
  ├── mis_payroll_documents.person_id
  ├── mis_expenses.person_id (NULL ON DELETE)
  ├── mis_khata_entries.person_id
  ├── mis_stock_lots.person_id (NULL ON DELETE)
  ├── mis_machine_operators.person_id
  └── mis_theka_entries.person_id

mis_plastic_receipts ──CASCADE── mis_plastic_receipt_lines
mis_plastic_receipts ── stock movements reference_type=receipt / lots.source_receipt_id
mis_dana_purchases ──CASCADE── mis_dana_purchase_lines
mis_dana_production_batches ── inputs/outputs; consumes lot 1, produces lot 5
mis_stock_lots ──RESTRICT── mis_stock_movements.lot_id
```

**People 7–12** have no rows in any of those child tables except `mis_person_roles`. That is why they are the only people in category B.

Posted documents cannot be deleted while movements exist (`lot_id` is restricting). Cancel writes reversing movements first; `StockLot::deleteEmptyOrphansTouchedBy` may then remove empty lots that have **no remaining movements**.

---

## 8. Expected impact if only category B is approved

| Area | Effect |
| --- | --- |
| Admin login | Unchanged. `suraj@email.com` / existing password still works. Sessions table cleared, so a new login cookie is issued. |
| Stock | Unchanged (200 kg raw, 150 kg dana). |
| Khata | Unchanged. |
| Payments / allocations | None exist. |
| Sales / bag production / website enquiries | Already empty. |
| Reports | People list loses six unused “abbas” customers. Totals for stock, purchases, payroll, expenses unchanged. |
| Document numbers | Unchanged (`receipt` next_value remains 4, etc.). |

---

## 9. Proposed deletion list (category B only)

| # | What | Rows | Why |
| ---: | --- | ---: | --- |
| 1 | `mis_person_roles` where `person_id` IN (7,8,9,10,11,12) | 6 | Dummy customer roles |
| 2 | `mis_people` where `id` IN (7,8,9,10,11,12) | 6 | Duplicate dummy customers, no documents |
| 3 | `sessions` (all) | 501 | Not credentials; expired/accumulated session payloads |

Guards that must pass inside the transaction before any delete:

- None of those person ids appear in receipts, dana purchases, orders, invoices, payments, payroll, expenses, khata, stock lots, operators, or theka.
- `users` count stays 1 and id 1 email stays `suraj@email.com`.

### 9.1 Proposed SQL (not executed)

```sql
START TRANSACTION;

-- Abort if any of the dummy people gained documents since this audit.
SELECT COUNT(*) AS unexpected_links
FROM (
    SELECT person_id FROM mis_plastic_receipts WHERE person_id IN (7,8,9,10,11,12)
    UNION ALL
    SELECT person_id FROM mis_dana_purchases WHERE person_id IN (7,8,9,10,11,12)
    UNION ALL
    SELECT person_id FROM mis_sales_customer_orders WHERE person_id IN (7,8,9,10,11,12)
    UNION ALL
    SELECT person_id FROM mis_sales_invoices WHERE person_id IN (7,8,9,10,11,12)
    UNION ALL
    SELECT person_id FROM mis_payment_documents WHERE person_id IN (7,8,9,10,11,12)
    UNION ALL
    SELECT person_id FROM mis_payroll_documents WHERE person_id IN (7,8,9,10,11,12)
    UNION ALL
    SELECT person_id FROM mis_khata_entries WHERE person_id IN (7,8,9,10,11,12)
    UNION ALL
    SELECT person_id FROM mis_stock_lots WHERE person_id IN (7,8,9,10,11,12)
    UNION ALL
    SELECT person_id FROM mis_expenses WHERE person_id IN (7,8,9,10,11,12)
    UNION ALL
    SELECT person_id FROM mis_machine_operators WHERE person_id IN (7,8,9,10,11,12)
    UNION ALL
    SELECT person_id FROM mis_theka_entries WHERE person_id IN (7,8,9,10,11,12)
) linked;
-- Expected: 0. If not 0, ROLLBACK.

DELETE FROM mis_person_roles
WHERE person_id IN (7,8,9,10,11,12);

DELETE FROM mis_people
WHERE id IN (7,8,9,10,11,12);

DELETE FROM sessions;

-- Confirm login row untouched.
SELECT id, email, role, is_active FROM users;
-- Expected: 1 row, id=1, suraj@email.com, admin, 1

COMMIT;
```

### 9.2 Equivalent Laravel (preferred if you approve)

Same guards, one transaction, no schema change:

```php
DB::transaction(function () {
    $ids = [7, 8, 9, 10, 11, 12];

    $links = collect([
        'mis_plastic_receipts',
        'mis_dana_purchases',
        'mis_sales_customer_orders',
        'mis_sales_invoices',
        'mis_payment_documents',
        'mis_payroll_documents',
        'mis_khata_entries',
        'mis_stock_lots',
        'mis_expenses',
        'mis_machine_operators',
        'mis_theka_entries',
    ])->sum(fn (string $table) => DB::table($table)->whereIn('person_id', $ids)->count());

    if ($links !== 0) {
        throw new RuntimeException("Abort: dummy people have {$links} linked rows.");
    }

    DB::table('mis_person_roles')->whereIn('person_id', $ids)->delete();
    DB::table('mis_people')->whereIn('id', $ids)->delete();
    DB::table('sessions')->delete();

    $admin = DB::table('users')->where('id', 1)->first();
    if ($admin?->email !== 'suraj@email.com' || $admin?->role !== 'admin') {
        throw new RuntimeException('Abort: admin user changed unexpectedly.');
    }
});
```

---

## 10. Before-and-after counts (category B only)

| Table | Before | After (if B approved) |
| --- | ---: | ---: |
| `users` | 1 | 1 |
| `password_reset_tokens` | 0 | 0 |
| `sessions` | 501 | 0 |
| `mis_people` | 13 | 7 |
| `mis_person_roles` | 14 | 8 |
| `mis_plastic_receipts` | 3 | 3 |
| `mis_dana_purchases` | 1 | 1 |
| `mis_dana_production_batches` | 1 | 1 |
| `mis_payroll_documents` | 1 | 1 |
| `mis_expenses` | 1 | 1 |
| `mis_stock_lots` | 5 | 5 |
| `mis_stock_movements` | 6 | 6 |
| `mis_khata_entries` | 9 | 9 |
| `mis_app_settings` | 7 | 7 |
| All other MIS tables | (as in §3) | unchanged |

---

## 11. What I need from you

Reply with one of:

1. **Approve category B only** — delete dummy people 7–12 and clear `sessions`. Then I will verify admin login, people list, stock, and khata.
2. **Approve B plus idempotency keys.**
3. **Also approve a trial-books wipe (category C documents)** — I will then write a cancel-based Phase 2 (still no `TRUNCATE` / no user deletes) and wait for a second explicit approval before running it.
4. **Change the lists** — tell me which people/documents are real factory records.

Until that reply, the live database is unchanged except for the backup files under `/home/shopoqze/backups/`.
