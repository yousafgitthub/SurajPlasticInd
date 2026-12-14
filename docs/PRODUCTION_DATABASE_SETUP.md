# Production database setup — New Suraj Plastic

**Status:** Cut over 10 December 2026. Live MIS uses `shopoqze_surajplastic_prod` / `shopoqze_nsp_prod`. Test database `shopoqze_suraj_test` is unused by the app and was not modified. **Do not delete the test database until separately approved.**  
**Date:** 10 December 2026  
**App path:** `/home/shopoqze/repos/surajplasticind-test`  
**Live URL:** `https://app.newsurajplastic.com`

This document is the source of truth for creating a **new empty production MySQL database** and pointing the live app at it. It does **not** clean or copy `shopoqze_suraj_test`.

---

## 1. Live connection today (identity only)

Read from Laravel config on the host (password not printed):

| Item | Value |
| --- | --- |
| Driver | `mysql` |
| Host | `127.0.0.1` |
| Port | `3306` |
| **Database** | `shopoqze_suraj_test` |
| **Username** | `shopoqze_suraj_test` |
| Password | set (not recorded here) |
| `APP_ENV` | `staging` |
| `APP_DEBUG` | `false` |
| `APP_URL` | `https://app.newsurajplastic.com` |

cPanel prefixes every MySQL name with `shopoqze_`. The suggested production names:

| Role | Name you type in cPanel | Full name MySQL will use |
| --- | --- | --- |
| Database | `surajplastic_prod` | `shopoqze_surajplastic_prod` |
| User | `nsp_prod` | `shopoqze_nsp_prod` |

If cPanel shortens the suffix, record the **full** names it displays and use those in `.env`.

The production user must be **new**. Do not reuse `shopoqze_suraj_test`.

Reference dump of the old database (leave it): `/home/shopoqze/backups/shopoqze_suraj_test-2026-12-10-pre-cleanup.sql.gz`

---

## 2. Authentication (no Spatie)

| Piece | How it works |
| --- | --- |
| Users | Table `users` |
| Roles | Column `users.role`: `admin` or `staff` (`App\Enums\UserRole`) |
| Active flag | `users.is_active` |
| Permissions | Middleware `admin` / `active`. No permissions tables |
| First admin | `GET /setup` **or** `php artisan suraj:create-admin` |
| Default seeder | `DatabaseSeeder` creates **no users** |

`/setup` also runs `MisMasterDataSeeder` (halls, machines, bag product names). **Do not use `/setup` for production** if you want to avoid that catalogue. Use `suraj:create-admin` with a prompted password (never `--password=` in shell history if you can avoid it; the command supports a hidden prompt).

After an admin exists, `/setup` returns 404.

---

## 3. Migration review (23 files)

All are additive schema (plus two data inserts that are catalogues, not transactions).

| Migration | What it does |
| --- | --- |
| `0001_01_01_000000_create_users_table` | `users`, `password_reset_tokens`, `sessions` |
| `0001_01_01_000001_create_cache_table` | `cache`, `cache_locks` |
| `0001_01_01_000002_create_jobs_table` | `jobs`, `job_batches`, `failed_jobs` |
| `2026_11_27_000001_add_role_and_is_active_to_users_table` | `role`, `is_active` |
| `2026_11_27_100000_create_mis_foundation_tables` | people, roles, halls, machines, products, dana/expense/waste categories, counters |
| `2026_11_27_100001_create_mis_stock_and_khata_tables` | lots, movements, khata |
| `2026_11_27_100002_create_mis_plastic_receipt_tables` | receipts + lines |
| `2026_11_27_100003_create_mis_sorting_tables` | sorting |
| `2026_11_27_100004_create_mis_dana_document_tables` | dana production + purchases |
| `2026_11_27_100005_create_mis_bag_and_sales_tables` | bags, orders, invoices, payments |
| `2026_11_27_100006_create_mis_payroll_and_misc_tables` | operators, payroll, expenses, finance log, imports, waste records |
| `2026_11_27_120000_create_mis_material_colors_and_line_fks` | colours + line FKs |
| `2026_12_04_100000_add_details_to_material_masters` | extra master columns |
| `2026_12_06_100000_simplify_dana_production_and_purchase_lines` | line shape |
| `2026_12_06_120000_create_mis_idempotency_keys_table` | idempotency |
| `2026_12_06_130000_seed_expense_categories` | **inserts 6 expense categories** (Electricity, Gas, Machine repair, Kitchen, Maintenance, Other) |
| `2026_12_06_160000` / `160100` | order/invoice progress columns + backfill (no-op on empty tables) |
| `2026_12_06_180000_create_mis_daily_closing_tables` | cash accounts **inserts Factory Cash + Bank Account (opening 0)**, daily closings |
| `2026_12_06_200000_create_mis_app_settings_table` | settings table (empty) |
| `2026_12_08_120000_add_person_and_paid_amount_to_expenses` | expense columns |
| `2026_12_08_140000_create_mis_website_enquiries_table` | public quote inbox |
| `2026_12_08_160000_add_lot_identity_to_stock_lots` | lot identity (no lots yet) |

`php artisan migrate` on an **empty** database creates tables. It does **not** copy test receipts, stock, khata, people, or users.

`AppServiceProvider` already calls `DB::prohibitDestructiveCommands` outside PHPUnit, so `migrate:fresh`, `migrate:refresh`, `migrate:reset`, `migrate:rollback`, and `db:wipe` are blocked.

---

## 4. Seeder review

| Seeder / command | Creates | Production decision |
| --- | --- | --- |
| `DatabaseSeeder` | nothing | **Do not run** (`db:seed` is unnecessary) |
| `MisMasterDataSeeder` / `suraj:seed-master-data` | material categories (incl. Mixed/Unsorted), 7 colours, Hall A/B/C, 6 machines, 4 dana types, bag products Suraj / Light Start / Abha / Crystal, expense categories (duplicate of migration) | **Do not run as a whole.** Halls, machines, and bag names are factory-specific, not required for login. Staff can create them in Admin. |
| `/setup` | admin user **plus** full `MisMasterDataSeeder` | **Do not use** for this cutover |
| `suraj:create-admin` | one `admin` user only | **Use this** after migrate, with a password you supply at the prompt |

Company settings: empty table is valid. The public site falls back to “New Suraj Plastic Industry”. Fill real address/phone later under Settings.

---

## 5. GitHub Actions (already safe; keep it that way)

`.github/workflows/deploy-production.yml`:

- rsync exclude list includes `.env` and `storage/app`
- remote step is Composer + `optimize:clear` / `config:cache` / `route:cache` / `view:cache` / `storage:link`
- **does not** run `migrate`, `db:seed`, `db:wipe`, or `migrate:fresh`

After cutover, deploys keep using whatever `DB_*` is in the server `.env`. Changing that file is a manual SSH step, not CI.

Proposed extra comment in the remote step (code change, after you approve): “Never run migrate or db:wipe here.”

---

## 6. cPanel — create the empty database (you do this; I will not until you say so)

1. cPanel → **Tools** → **MySQL Databases** (not phpMyAdmin, not Remote MySQL).
2. **Create New Database:** type `surajplastic_prod` → Create. Confirm the full name is `shopoqze_surajplastic_prod`.
3. **Add New User:** username `nsp_prod`. Use **Generate Password**, copy it to a password manager. Strength must be strong. Create.
4. **Add User To Database:** user `shopoqze_nsp_prod` + database `shopoqze_surajplastic_prod` → **ALL PRIVILEGES** on **that database only** → Make Changes.
5. Do **not** add this user to `shopoqze_suraj_test`.
6. Do **not** delete or change `shopoqze_suraj_test` / `shopoqze_suraj_test`.

Host for `.env` is `127.0.0.1` (same as today). Character set utf8mb4 (cPanel default).

Send me (in chat is OK for names, **not** for the password if you prefer a separate channel):

- Full database name
- Full username
- Confirmation that the password is stored in your password manager

I will **not** put the password in git, seeders, or GitHub Actions.

---

## 7. Initialization plan (after you approve, and after the empty DB exists)

Live site stays on `shopoqze_suraj_test` until step E.

Laravel on this host uses `config:cache`. Cached config **ignores** `.env` and shell overrides. Sequence:

**A. Confirm target (read-only)**  
Connect with the new user and `SELECT DATABASE();` — must be `shopoqze_surajplastic_prod`. Confirm `shopoqze_suraj_test` still has its current row counts.

**B. `php artisan config:clear`**  
Live requests then read `.env`, which still points at the **test** database. Public site keeps working.

**C. Migrate the new database only** (env vars override `.env` because config is uncached):

```bash
cd /home/shopoqze/repos/surajplasticind-test
DB_DATABASE=shopoqze_surajplastic_prod \
DB_USERNAME=shopoqze_nsp_prod \
DB_PASSWORD='…from password manager…' \
php artisan migrate --force --no-interaction
```

Forbidden: `migrate:fresh`, `migrate:refresh`, `db:wipe`, `db:seed`, `migrate:rollback`.

**D. Create the first admin on the new database** (same env overrides; password prompted, not in git):

```bash
DB_DATABASE=shopoqze_surajplastic_prod \
DB_USERNAME=shopoqze_nsp_prod \
DB_PASSWORD='…' \
php artisan suraj:create-admin --name="…" --email="…"
```

**E. Cut over `.env` on the server only**

```
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=shopoqze_surajplastic_prod
DB_USERNAME=shopoqze_nsp_prod
DB_PASSWORD=…

APP_ENV=production
APP_DEBUG=false
APP_URL=https://app.newsurajplastic.com
```

Then `php artisan config:cache` (and route/view cache).  
Do not change `DB_*` for `shopoqze_suraj_test`.

**F. Prove the cutover**

- `SELECT DATABASE()` through artisan on the server = `shopoqze_surajplastic_prod`
- `users` = 1 (new admin), `mis_people` = 0, receipts/purchases/production/sales/khata = 0
- Login at `https://app.newsurajplastic.com/login`
- Public site and quote form still 200; a test enquiry (if you want) lands in the **new** `mis_website_enquiries`
- `shopoqze_suraj_test` row counts unchanged from the audit

---

## 8. What you must approve before I run anything

Reply with:

1. **cPanel names** — confirm `shopoqze_surajplastic_prod` / `shopoqze_nsp_prod` (or the names cPanel actually created).
2. **Admin identity** — name + email for `suraj:create-admin`. Password: you type it at the SSH prompt, or tell me a channel to receive it. I will not commit it.
3. **Seeders** — confirm **skip** `MisMasterDataSeeder` and **skip** `/setup`.
4. **Initialize** — explicit “run migrate on the new database only”.
5. **Cut over** — explicit “point production `.env` at the new database”.

**Done 10 Dec 2026:** migrate (23 files) on `shopoqze_surajplastic_prod` only; one new admin `suraj@email.com`; `.env` cut over; `APP_ENV=production`. Test DB row counts were unchanged at cutover (13 people, 3 receipts). Do not put passwords in this file.

Until those approvals, I will not create the cPanel database, will not migrate, and will not edit `.env`.

---

## 9. Old test database retirement (later, separate approval)

| Item | Value |
| --- | --- |
| Database | `shopoqze_suraj_test` |
| User | `shopoqze_suraj_test` |
| Used by | this Laravel app **until cutover**; no other domain should use it |
| Backup | `/home/shopoqze/backups/shopoqze_suraj_test-2026-12-10-pre-cleanup.sql.gz` |

Do **not** drop the database or user until you approve a separate retirement report after production login and workflows are verified.

---

## 10. Backup / restore of the **new** production database (after it exists)

Dump (names only; credentials from `.env`):

```bash
mysqldump --single-transaction --routines --triggers --no-tablespaces \
  shopoqze_surajplastic_prod \
  > /home/shopoqze/backups/shopoqze_surajplastic_prod-YYYYMMDD.sql
chmod 600 /home/shopoqze/backups/shopoqze_surajplastic_prod-YYYYMMDD.sql
```

Restore is an emergency overwrite of the **production** database only, never of `shopoqze_suraj_test`, and only on explicit request.
