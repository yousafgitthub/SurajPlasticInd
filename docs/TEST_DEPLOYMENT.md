# SurajPlasticInd — Testing deployment (`test.shopledgerapp.com`)

Temporary staging environment for GitHub **`master`**. Production (`shopledgerapp.com`) must remain unchanged.

| Item | Value |
|------|--------|
| Repository | https://github.com/yousafgitthub/SurajPlasticInd |
| Branch | `master` |
| Deployed `master` commit | `441768b` (`update1`, tracking `origin/master`, verified 2026-12-01) |
| Testing URL | https://test.shopledgerapp.com |
| Apex / prod IP (confirmed) | `198.54.114.248` |
| cPanel user / home | `shopoqze` → `/home/shopoqze` |
| cPanel host | `server64.web-hosting.com` (Jupiter theme) |
| Hosting PTR | `server64-1.web-hosting.com` |
| Production apex SSL | Active (AutoSSL on primary domain) |
| Test DNS | Resolves to `198.54.114.248`. HTTPS is live. |

---

## Phase 1 — Project audit

### Stack

| Component | Requirement |
|-----------|-------------|
| Framework | **Laravel 13** (`laravel/framework` ^13.17) + **Inertia.js** (`inertiajs/inertia-laravel` ^3.8) |
| PHP | **^8.3** (`composer.json`) |
| Frontend build | **Vite 6** + **React 18** (`npm run build`) — assets in `public/build` (not in Git) |
| Database | **MySQL** (recommended for MIS); SQLite optional for local only |
| App entry | **Document root = `public/`** (`public/index.php`, Laravel `.htaccess`) |
| Health check | `GET /up` (Laravel 13) |
| Initial admin | `GET /setup` when no admin user exists |

Legacy **Next.js** (`next dev`, `src/`) is **not** the deploy path; production MIS is Laravel + Inertia only.

### Install / build (from `composer.json` `setup` script)

```bash
composer install --no-dev --optimize-autoloader
cp .env.example .env   # then edit for testing — never commit
php artisan key:generate
php artisan migrate --force   # testing DB only
npm ci
npm run build
php artisan storage:link
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

For staging without Node on the server: run `npm ci && npm run build` on a dev machine, then upload **`public/build/`** only (still run Composer on the server).

### Environment variables (from `.env.example`)

| Variable | Notes |
|----------|--------|
| `APP_NAME`, `APP_ENV`, `APP_KEY`, `APP_DEBUG`, `APP_URL` | Set `APP_URL=https://test.shopledgerapp.com`, `APP_ENV=staging` or `production`, `APP_DEBUG=false` on staging |
| `DB_*` | **Dedicated test database** — not production |
| `SESSION_DRIVER` | `database` (requires sessions table — default migrations) |
| `SESSION_SECURE_COOKIE` | `true` when HTTPS is active |
| `CACHE_STORE`, `QUEUE_CONNECTION` | `file` / `sync` OK on shared hosting |
| `MAIL_*` | Use `log` or a test mailer; optional for login-only smoke tests |
| `VITE_APP_NAME` | Set at build time |

### Writable paths (Linux hosting)

- `storage/` (and subdirs)
- `bootstrap/cache/`
- `storage/app/public/` after `php artisan storage:link`

### Database

12+ migrations under `database/migrations/` (users, cache, sessions, full `mis_*` schema). Run **`php artisan migrate --force`** only against the **testing** database.

### Database safety (mandatory)

- Never drop or truncate tables on shared/production MySQL.
- Never run `migrate:fresh`, `migrate:refresh`, `migrate:reset`, `migrate:rollback`, or `db:wipe` except PHPUnit (sqlite `:memory:` via `phpunit.xml`).
- `AppServiceProvider` calls `DB::prohibitDestructiveCommands()` outside unit tests, so those Artisan commands fail against Laragon/hosting MySQL.
- Prefer additive migrations. Do not drop columns because UI fields were removed.
- Deploy with `php artisan migrate --force` only. Cancelled documents stay in the table; do not delete posted history.

### MySQL 1071 — root cause (utf8mb4 + shared-host index cap)

**Cause:** `utf8mb4` uses up to **4 bytes/character** in indexes. Many shared hosts cap total index size at **~1000 bytes**. Laravel’s default `varchar(255)` keys exceed that; **composite** indexes on multiple strings (e.g. `failed_jobs`) fail even after shortening singles to 191.

**App-wide fix:** `App\Database\ConfigureSharedMysqlSchema` (booted from `AppServiceProvider`) sets `Schema::defaultStringLength` from `config/database.php` → `schema.default_string_length` (default **191**). Multi-column indexed strings use `schema.indexed_string_length` (default **100**). Override with `DB_STRING_LENGTH` / `DB_INDEXED_STRING_LENGTH` in `.env` if needed.

The utf8mb4 index fix is already in migrations. Do **not** drop tables as a normal deploy step. If a dedicated test schema was already created with the old varchar lengths, rebuild **that test schema only** — never production.

### Runtime compatibility (shared hosting)

**Likely Namecheap shared (LiteSpeed)** — apex responds with `Server: LiteSpeed`, static marketing site; **not** Laravel on production apex.

| Requirement | Shared hosting risk |
|-------------|---------------------|
| PHP 8.3+ | Must set **MultiPHP** to **8.3** (or 8.4 if offered) for the test domain |
| `composer` | Needs **SSH** or **cPanel Terminal**; some plans restrict long Composer runs |
| `npm run build` | Often **not** on shared PHP plans — build locally or use cPanel **Setup Node.js App** if available |
| Document root subdirectory | Must point domain to **`.../SurajPlasticInd/public`**, not repo root |
| `mod_rewrite` | Required — standard on LiteSpeed/cPanel |

**Do not assume** shared hosting works until **PHP version** and **build strategy** are confirmed on the account.

---

## Phase 1 — Hosting audit (observed vs unknown)

### Observed (no cPanel login required)

| Check | Result |
|-------|--------|
| Provider | Namecheap ecosystem (`*.web-hosting.com`) |
| Hosting type (inferred) | **Shared** (LiteSpeed, single shared IP) |
| Server hostname | `server64-1.web-hosting.com` |
| Server IP | `198.54.114.248` |
| Production site | Static Shop Ledger landing page at `https://shopledgerapp.com` |
| `test.shopledgerapp.com` DNS | **NXDOMAIN** — not created |
| SSL on apex | HTTPS works on apex (verify cert in browser after subdomain exists) |

### Confirmed from cPanel (2026-12-01)

| Check | Status |
|-------|--------|
| Hosting type | **Namecheap shared** (LiteSpeed, shared IP) |
| cPanel URL | `https://server64.web-hosting.com:2083` |
| cPanel username / home | **`shopoqze`** / **`/home/shopoqze`** |
| Shared IP | **`198.54.114.248`** (use for DNS only if Advanced DNS is required) |
| Primary domain | `shopledgerapp.com` (leave docroot unchanged) |
| SSL on account | **Active** on primary — enable for test host after subdomain exists |
| **SSH** / **Terminal** / **Git** | **Confirm in cPanel** (search these tools) |
| Production document root | **Note from Domains** (e.g. `public_html`) — **do not reuse** |
| PHP ≥ 8.3 for test domain | **Set in MultiPHP Manager** after subdomain is created |

---

## Phase 2 — Create subdomain (manual, production-safe)

**Do not** change apex DNS, nameservers, or delete existing records without explicit approval.

### If DNS uses Namecheap hosting nameservers (typical)

Creating the subdomain in **cPanel** usually adds the correct **A** record automatically.

1. Log in to **cPanel** for the `shopledgerapp.com` account.
2. **Domains** → **Create A New Domain** (or **Subdomains** on older themes).
3. Domain: `test.shopledgerapp.com`
4. **Uncheck** “Share document root with `shopledgerapp.com`”.
5. Document root: use a **new** folder, e.g.  
   `test.shopledgerapp.com`  
   (final Laravel docroot will be the **`public`** folder inside the clone — see Phase 5).
6. Create.

**Verify DNS** (after propagation):

```text
nslookup test.shopledgerapp.com
```

Expect **`198.54.114.248`** only if that is the IP cPanel shows for this account (match **cPanel → Server Information**, not guesses).

### If DNS is **Namecheap Advanced DNS** only (no auto-record)

**Ask for confirmation** before adding:

| Type | Host | Value | TTL |
|------|------|-------|-----|
| A | `test` | *(cPanel “Shared IP Address”)* | Automatic |

**Never** invent the IP; copy from cPanel **Server Information → Shared IP Address**.

---

## Phase 3 — Clone repository (isolated directory)

Prefer a path **outside** any production web root.

### Option A — cPanel **Git Version Control**

1. **Git Version Control** → **Create**.
2. Clone URL: `https://github.com/yousafgitthub/SurajPlasticInd.git`
3. Repository path: e.g. `/home/shopoqze/repos/surajplasticind-test` (not under prod `public_html` if that serves production).
4. After clone: **Checkout** branch **`master`**.
5. Verify commit: `376712d` (or newer on `origin/master`).

### Option B — SSH / Terminal

```bash
cd ~
mkdir -p repos && cd repos
git clone https://github.com/yousafgitthub/SurajPlasticInd.git surajplasticind-test
cd surajplasticind-test
git checkout master
git rev-parse HEAD
```

**Safety:** Do not clone into production `public_html` root without pointing docroot at `public/` only.

---

## Phase 4 — Testing environment configuration

### 4.1 Point document root to Laravel `public`

In cPanel **Domains** → manage `test.shopledgerapp.com`:

- Set document root to:  
  `/home/shopoqze/repos/surajplasticind-test/public`  
  (adjust path to match clone location.)

Never expose repo root (`.env`, `vendor/`, `storage/` above web).

### 4.2 MySQL (testing only)

1. cPanel → **MySQL Databases**.
2. Create database: e.g. `shopoqze_suraj_test`.
3. Create user + strong password; grant **ALL** on that database only.
4. Do **not** reuse production DB name/user.

### 4.3 `.env` on server

Create **only on server** (not in Git):

```ini
APP_NAME="Suraj Plastic MIS (TEST)"
APP_ENV=staging
APP_KEY=base64:...   # from php artisan key:generate
APP_DEBUG=false
APP_URL=https://test.shopledgerapp.com

DB_CONNECTION=mysql
DB_HOST=localhost
DB_PORT=3306
DB_DATABASE=shopoqze_suraj_test
DB_USERNAME=shopoqze_suraj_testu
DB_PASSWORD=***

SESSION_DRIVER=database
SESSION_SECURE_COOKIE=true

CACHE_STORE=file
QUEUE_CONNECTION=sync
MAIL_MAILER=log
```

### 4.4 PHP version

cPanel → **MultiPHP Manager** → select **PHP 8.3+** for `test.shopledgerapp.com`.

### 4.5 Dependencies and build

From app root (not `public/`):

```bash
composer install --no-dev --optimize-autoloader
php artisan key:generate
php artisan migrate --force
php artisan storage:link
# If Node available on server:
npm ci && npm run build
php artisan config:cache
```

Permissions (if needed):

```bash
chmod -R ug+rwx storage bootstrap/cache
```

### 4.6 First login

Visit `https://test.shopledgerapp.com` → should redirect to **`/setup`** if empty DB. Create the test admin once.  
(`/setup` returns 404 after an admin exists — by design.)

---

## Phase 5 — Deploy / update from `master`

```bash
cd ~/repos/surajplasticind-test
git fetch origin
git checkout master
git pull origin master
composer install --no-dev --optimize-autoloader
php artisan migrate --force
npm ci && npm run build   # or upload public/build from CI/dev machine
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

---

## Phase 6 — HTTPS

1. Confirm `test.shopledgerapp.com` resolves to the hosting IP.
2. cPanel → **SSL/TLS Status** or **AutoSSL** → run/include the subdomain.
3. **Force HTTPS** (cPanel “Domains” redirect **or** `.htaccess` only under `public/` for this vhost):

```apache
RewriteCond %{HTTPS} !=on
RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
```

Do **not** change SSL for `shopledgerapp.com` unless only adding a separate vhost redirect for the test host.

---

## Phase 7 — Verification checklist

- [ ] https://test.shopledgerapp.com loads (no 500)
- [ ] Valid TLS certificate
- [ ] `https://test.shopledgerapp.com/up` returns Laravel health OK
- [ ] `/setup` or `/login` works
- [ ] Dashboard after login
- [ ] Static assets (`/build/assets/*`) load
- [ ] Create a receipt/invoice row — confirms DB write to **test** DB only
- [ ] No credentials in Git; `.env` only on server

---

## Phase 8 — Teardown (temporary environment)

1. Remove AutoSSL / delete subdomain in cPanel (test vhost only).
2. Drop MySQL database `CPUSER_suraj_test` and user.
3. `rm -rf ~/repos/surajplasticind-test` (or archive).
4. Remove DNS **A** record for `test` **only** if it was added manually in Advanced DNS.

Production `shopledgerapp.com` paths, DB, and SSL remain untouched.

---

## Deployment directory (fill after install)

| Field | Value |
|-------|--------|
| cPanel user | `shopoqze` |
| Home directory | `/home/shopoqze` |
| Git clone path | `/home/shopoqze/repos/surajplasticind-test` |
| Document root | `/home/shopoqze/test.shopledgerapp.com` (bootstrap `index.php` loads the repo; do not point this at `/public_html`) |
| Laravel `public/` | `/home/shopoqze/repos/surajplasticind-test/public` (`public/build` and `public/storage` symlink are in place) |
| Test DB name | `shopoqze_suraj_test` on `127.0.0.1` (not `shopoqze_shopledger`) |
| SSL | Certificate CN `test.shopledgerapp.com`, issuer SSL.com, valid through 2027-06-17. HTTP redirects to HTTPS. |
| Last deployed commit | `441768b` on `master` |
| PHP | 8.3.37 (CLI and web) |
| Laravel | 13.44.1 |
| Migrations | 12 ran, 0 pending |

---

## Safety rules (summary)

- No production DB credentials or migrations on prod.
- No overwrite of production `public_html` / docroot.
- No `.env` in Git.
- DNS/nameserver changes only with explicit confirmation.

---

## Deployment execution log (2026-12-01)

| Phase | Status | Notes |
|-------|--------|--------|
| 1 Hosting audit | **Partial** | cPanel user `shopoqze`, home `/home/shopoqze`, shared IP **verified** `198.54.114.248` (from your General Information). SSH port 22 **timeout** from this machine. |
| 2 Subdomain / DNS | **Not done** | `test.shopledgerapp.com` still **NXDOMAIN**. Needs cPanel session. |
| 3 Git clone on server | **Not done** | Blocked: no cPanel/Terminal access. |
| 4 Test MySQL | **Not done** | Blocked: no cPanel. |
| 5 Laravel `.env` on server | **Not done** | Template: `.env.staging.example` in repo (no secrets). |
| 6 Composer + frontend build | **Partial (local)** | `master` @ `376712d`; `npm run build` OK (Vite 6.4.6, Node v22). Upload `public/build/` to server after clone. |
| 7 `migrate --force` | **Not done** | Test DB only; blocked until server `.env`. |
| 8 SSL for test host | **Not done** | After subdomain exists → AutoSSL. |
| 9 Smoke tests | **Not done** | URL not live. |

### Access blocker

Cursor **Browser** does not share cookies with your normal Chrome/Edge session. Complete login in Cursor **Browser** (`https://server64.web-hosting.com:2083/`, user `shopoqze`) or use **cPanel Terminal** with `scripts/cpanel-first-deploy.sh` after UI steps above.

### Local build artifact (ready to upload)

| Item | Value |
|------|--------|
| Git commit | `376712d74c4d5e6a5ccb3f97e1a2773648efa507` |
| Node (local) | v22.14.0 |
| Vite build | 6.4.6 — output in `public/build/` (upload if server has no npm) |
| PHP (local) | 8.5.4 |
| Staging env template | `.env.staging.example` |

The table above is the earlier audit. The live check below replaces it.

## Verified live (2026-12-01)

Checked from the logged-in cPanel Terminal and from outside the server.

| Check | Result |
|-------|--------|
| URL | https://test.shopledgerapp.com |
| Commit | `441768b` on `master` (`origin/master`) |
| PHP | 8.3.37, extensions include mbstring, openssl, pdo_mysql, tokenizer, xml, ctype, bcmath, fileinfo, curl |
| Laravel | 13.44.1 |
| `.env` | `APP_ENV=staging`, `APP_DEBUG=false`, `APP_URL=https://test.shopledgerapp.com`, `SESSION_SECURE_COOKIE=true`, `APP_KEY` set, database `shopoqze_suraj_test` |
| Migrations | 12 ran, 0 pending. No fresh/wipe/refresh was run. |
| Document root | `/home/shopoqze/test.shopledgerapp.com` |
| Assets | `public/build` present; CSS and JS return 200 |
| Storage | `public/storage` symlink exists; `storage` and `bootstrap/cache` are writable |
| HTTPS | Cert CN `test.shopledgerapp.com` (SSL.com), through 2027-06-17. HTTP returns 301 to HTTPS. |
| App | `/` and `/login` redirect to `/setup` because no administrator exists yet. `/setup` renders `Auth/Setup`. `/up` reports the application up. |
| Production | https://shopledgerapp.com still serves the existing marketing site (unchanged). |

### Update from `master`

The server has no `npm`. Build assets locally, then on the server:

```bash
cd ~/repos/surajplasticind-test
git pull origin master
composer install --no-dev --optimize-autoloader
php artisan migrate --force
php artisan config:clear
php artisan view:clear
```

Upload the new `public/build/` after `npm run build`. Do not run `migrate:fresh`, `migrate:refresh`, or `db:wipe`.

### One-command deploy from Windows (SSH port 21098)

When your machine can reach **`shopoqze@198.54.114.248`** on port **21098** with key **`~/.ssh/deploy_gym_ed25519`** (port 22 often times out from local networks):

```powershell
cd D:\laragon\www\SurajPlasticInd
.\scripts\deploy-test-ssh.ps1
```

Skips `npm run build` if assets are already built: `.\scripts\deploy-test-ssh.ps1 -SkipBuild`.

This script only updates **`~/repos/surajplasticind-test`** and **`test.shopledgerapp.com`**. It does not modify production **`shopledgerapp.com`** or **`public_html`**.