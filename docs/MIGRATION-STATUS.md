# Migration Status — Next.js → Laravel + React + Inertia

**Date:** 2026-11-27  
**Scope:** Framework migration foundation only (no business database APIs).

## Architecture

| Layer | Before | After |
|---|---|---|
| Runtime | Next.js 14 App Router (port 3000) | Laravel 13 + Inertia 3 (PHP 8.3, web server / Laragon vhost) |
| Frontend | React 18 in `src/` | React 18 in `resources/js/` (Vite 6) |
| Routing | `src/app/(workspace)/**` | `routes/web.php` → `PageController` → Inertia pages |
| Styling | Tailwind 3 + `globals.css` | Same tokens/CSS in `resources/css/app.css` |
| Data | `FactoryStore` → `localStorage` `suraj-plastic.factory.v6` | **Unchanged** (still client-only) |
| Database | None | MySQL prepared via `.env.example`; local `.env` may use SQLite until credentials are set |

## Preserved (not deleted)

- Entire original Next.js tree: `src/`, `next.config.mjs`, `npm run dev:next`, etc.
- Use `dev:next` only for comparison until Inertia parity is signed off.

## FactoryStore / localStorage

- Logic copied to `resources/js/store/FactoryStore.tsx` (same behavior and storage key).
- **Future MySQL migration:** export JSON from browser (`localStorage.getItem('suraj-plastic.factory.v6')`), validate schema version, import via phased Artisan commands / seeders (one module per approved backend phase). No server migration in this task.

## Local development

**Requirements:** Laragon (or PHP 8.3+ with OpenSSL), Composer, Node 22.

Use Laragon’s PHP for Composer (system PHP 8.5 may lack OpenSSL):

```powershell
$env:Path = "D:\laragon\bin\php\php-8.3.16-Win32-vs16-x64;" + $env:Path
cd D:\laragon\www\SurajPlasticInd
composer install
cp .env.example .env   # fill DB_* for MySQL when ready
php artisan key:generate
npm install
```

**Terminal A — Vite:**

```bash
npm run dev
```

**Terminal B — Laravel:**

```bash
php artisan serve
# or map Laragon vhost document root to /public
```

**Production frontend:**

```bash
npm run build
```

**TypeScript (Inertia app):**

```bash
npm run typecheck
```

**Legacy Next.js (comparison only):**

```bash
npm run dev:next
```

## MySQL

Set in `.env` (see `.env.example`):

- `DB_CONNECTION=mysql`
- `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`

Do not invent credentials. Until MySQL is configured, SQLite is acceptable for framework boot only. **No factory business tables** were added in this migration.

## Migrated routes

All URLs from the phase docs are registered in `routes/web.php`, including:

`/`, `/settings`, `/waste/register`, `/waste/stock`, raw material, dana, bags, sales, purchases, people, and `/reports/*`.

## Migrated components

Business UI was **copied** from `src/` to `resources/js/` and adapted for Inertia:

- `next/link` → `@inertiajs/react` `Link`
- `useRouter` / `usePathname` / `useSearchParams` → `@/lib/inertia-navigation`
- Shell: `AppShell`, `Sidebar`, `Topbar`, shared `components/ui/*`, patterns, module screens, `FactoryStore`, domain modules (`factory`, `rawPlastic`, `dana`, `bags`, `sales`, `payroll`, `reports`).

Inertia wrappers live under `resources/js/Pages/**` (generated from Next `page.tsx` files via `scripts/generate-inertia-pages.mjs`).

## Dependencies

| Added | Removed / demoted |
|---|---|
| `laravel/framework`, `inertiajs/inertia-laravel` | Next.js no longer primary `npm run dev` |
| `@inertiajs/react`, `vite`, `laravel-vite-plugin`, `@vitejs/plugin-react` | — |
| `next` retained as devDependency for legacy `dev:next` | — |

## Verification (this session)

| Check | Result |
|---|---|
| `composer install` | OK |
| `php artisan route:list` | OK (all MIS routes registered) |
| `npm run typecheck` (Inertia) | OK |
| `npm run build` | OK |
| HTTP GET `/` (Inertia `data-page` present) | 200 |
| Browser UI parity vs reference | **Manual QA pending** (run Vite + Laravel, compare to `docs/design-reference/industrial-emerald-dashboard.png`) |
| FactoryStore in Inertia | **Manual QA pending** (same origin preserves `localStorage`) |

## Known limitations

1. **Dual frontend copies:** `src/` (Next) and `resources/js/` (Inertia). Update both or consolidate after Next removal.
2. **No auth, no REST APIs, no MySQL business schema.**
3. **Waste module** remains placeholder routes (Phase 06 not built).
4. **Page titles:** Inertia default title template; per-page metadata from Next `metadata` exports not ported yet.
5. **Composer on Windows:** prefer Laragon PHP 8.3 CLI (OpenSSL).

## Authentication (2026-11-27)

| Feature | Status |
|---|---|
| Laravel session login / logout (POST) | Implemented |
| Initial administrator `/setup` (one-time) | Implemented |
| Artisan `suraj:create-admin` | Implemented |
| Forgot / reset password (broker + mail config) | Implemented |
| Roles `admin` / `staff`, `is_active` | Implemented |
| All MIS routes behind `auth` + `active` | Implemented |
| `/administration` admin-only (403 for staff) | Implemented |
| Inertia shared `auth.user` (no secrets) | Implemented |
| Automated tests `AuthenticationFlowTest` | 15 passed (SQLite :memory:) |

**First administrator**

1. Visit `/setup` when no admin exists, **or**
2. Run: `php artisan suraj:create-admin` (interactive; only when no admin exists)

**Local mail for password reset**

- Set `MAIL_MAILER=log` and submit forgot-password — read `storage/logs/laravel.log` for the reset link (not verified against real SMTP in this task).
- For Laragon SMTP or another provider, set `MAIL_*` in `.env` per your environment.

**Remaining auth limitations**

- No public registration, no user CRUD UI, no email verification flow, no fine-grained staff permissions beyond admin route guard.

## Full-stack business modules (2026-11-27)

**Partial.** See `docs/FULL-STACK-IMPLEMENTATION-STATUS.md`.

| Module | MySQL + server posting | UI data source |
|--------|------------------------|----------------|
| **Raw plastic receiving** | **Done** | Inertia → MySQL |
| **Plastic sorting + stock list** | **Done** | Inertia → MySQL |
| **People Khata (read)** | **Partial** | MySQL ledger; person CRUD pending |
| Dana, bags, sales, payroll, reports, dashboard | Not started | `FactoryStore` / `localStorage` |

Audit matrix: `docs/MIS-LOCALSTORAGE-MIGRATION-AUDIT.md`.

Foundation:
- Migrations `2026_11_27_100000`–`100002`, `MisMasterDataSeeder` (material categories)
- Admin user CRUD (`/admin/users`)
- Import: `php artisan suraj:import-factory` — stub only

**Receiving routes** (`/raw-material/receiving/*`) no longer use `PageController` or localStorage for CRUD/post/cancel.

## Recommended next phase

1. **Sign-off:** Manual responsive QA on Laravel/Inertia vs Next and design reference.
2. **Remove Next runtime** (after backup/git checkpoint): delete or archive `src/app`, trim `next` from dependencies.
3. **Next backend slice:** Raw plastic **sorting** + stock listing on MySQL; then FactoryStore import tooling when modules exist.

**Do not implement business database modules until explicitly approved.**