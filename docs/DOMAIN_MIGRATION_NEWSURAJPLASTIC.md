# Domain migration — newsurajplastic.com

**Status:** Production domains are live (`newsurajplastic.com` public site, `app.newsurajplastic.com` MIS). GitHub Actions deploy from `master` is verified (run `48494997997`). `test.shopledgerapp.com` was retired 10 Dec 2026 (cPanel subdomain + DNS; repo and DB kept). See `docs/PRODUCTION_DEPLOYMENT.md`.

**Date:** 10 December 2026  
**Local repo:** `D:\laragon\www\SurajPlasticInd`  
**Live test app:** https://test.shopledgerapp.com  
**cPanel account:** `shopoqze` on `server64.web-hosting.com` (Namecheap shared, LiteSpeed)  
**Shared hosting IP:** `198.54.114.248`

This document is the source of truth for mapping **New Suraj Plastic** onto the existing Namecheap account **without moving, copying, or reinstalling** the Laravel application.

---

## 1. Detected paths (do not assume)

| Role | Path | Evidence |
| --- | --- | --- |
| cPanel home | `/home/shopoqze` | Prior live cPanel audit in `docs/TEST_DEPLOYMENT.md` |
| **Laravel project root (keep in place)** | `/home/shopoqze/repos/surajplasticind-test` | Deploy scripts, live deploy log |
| **Actual Laravel `public/` directory** | `/home/shopoqze/repos/surajplasticind-test/public` | Standard Laravel layout; confirmed on server |
| **Existing test-domain document root** | `/home/shopoqze/test.shopledgerapp.com` | cPanel vhost; **not** Laravel `public/` |
| Test-domain bootstrap front controller | `/home/shopoqze/test.shopledgerapp.com/index.php` | Matches `deploy/namecheap-test-docroot/index.php` (`$laravelRoot = '/home/shopoqze/repos/surajplasticind-test'`) |
| Test-domain static asset symlinks | `test.shopledgerapp.com/{build,images,storage}` → `repos/surajplasticind-test/public/{build,images,storage}` | `scripts/deploy-test-ssh.ps1` |
| Primary-domain document root (`shopledgerapp.com`) | `/home/shopoqze/public_html` | Namecheap default; serves Shop Ledger marketing site |
| Local project root (this machine) | `D:\laragon\www\SurajPlasticInd` | Current workspace |
| Local Laravel `public/` | `D:\laragon\www\SurajPlasticInd\public` | `public/index.php`, `public/.htaccess` |

**Do not point anything at `/home/shopoqze/public_html` for this migration** unless the owner explicitly wants the Shop Ledger site on the new hostname (they do not).

---

## 2. What the test-domain document root actually contains

The test vhost document root **does not contain the Laravel application**. It is a thin web-facing folder:

| File / link | Purpose |
| --- | --- |
| `index.php` | Bootstraps Laravel from `/home/shopoqze/repos/surajplasticind-test` |
| `.htaccess` | LiteSpeed/Apache front-controller rewrite (same rules as Laravel `public/.htaccess`) |
| `build` → symlink | Vite assets in Laravel `public/build` |
| `images` → symlink | `public/images` (logo, banners) |
| `storage` → symlink | `public/storage` → `storage/app/public` |

Application code, `.env`, `vendor/`, `storage/`, and the database stay under the repo path. That layout is why this migration **must not clone or reinstall** Laravel.

Namecheap cPanel **can** assign a custom document root under `/home/shopoqze/` (already proven by `test.shopledgerapp.com`). Whether the UI accepts the nested path `repos/surajplasticind-test/public` is **not yet confirmed** and is a Phase 2 check.

---

## 3. Critical finding: public website is not in `public_html`

There are **two different websites** on this hosting account.

| URL | What it is | Where the files live |
| --- | --- | --- |
| https://shopledgerapp.com | Shop Ledger POS **marketing** site | `/home/shopoqze/public_html` |
| https://test.shopledgerapp.com | Factory **MIS login** (`/` → `/login`) | Laravel app via test bootstrap |
| https://test.shopledgerapp.com/website | New Suraj Plastic **public factory website** | Laravel Blade views `resources/views/website/*`, routes in `routes/website.php` (`prefix: /website`) |

Live checks (10 Dec 2026):

- `https://test.shopledgerapp.com` → staff sign-in (“Factory Management Information System”).
- `https://test.shopledgerapp.com/website` → public factory site (“Quality Plastic Bags. Built for Your Business.”).
- `https://test.shopledgerapp.com/up` → “Application up”.
- `https://shopledgerapp.com` → Shop Ledger POS landing page (unrelated product).
- `https://newsurajplastic.com` → did not answer in time (parking / not on this host).

**Requested mapping** (`newsurajplastic.com` → `/home/shopoqze/public_html`) would serve the **Shop Ledger** site, not the factory website. It would also share or overwrite `shopledgerapp.com`. That is **not safe** and is **not** the existing public factory website.

The factory public site is part of the **same Laravel application** as the MIS. It is not a static export under `/website` on disk; `/website` is a URL prefix.

---

## 4. DNS (current)

| Hostname | Nameservers | A record (authoritative BasicDNS) | Meaning |
| --- | --- | --- | --- |
| `shopledgerapp.com` | `dns1.namecheaphosting.com`, `dns2.namecheaphosting.com` | `198.54.114.248` | On this cPanel account |
| `test.shopledgerapp.com` | (hosting DNS) | `198.54.114.248` | Live test app |
| `newsurajplastic.com` | `dns1.registrar-servers.com`, `dns2.registrar-servers.com` (**BasicDNS**) | `198.54.114.248` | Apex A; parking/URL-redirect removed |
| `www.newsurajplastic.com` | same | `198.54.114.248` | A record |
| `app.newsurajplastic.com` | same | `198.54.114.248` | A record |

MX (`eforward1`–`eforward5`) and SPF TXT (`v=spf1 include:spf.efwd.registrar-servers.com ~all`) are unchanged. Some resolvers may still cache the old parking IP `192.64.119.182` for a few minutes; query `dns1.registrar-servers.com` for the live answer.

---

## 5. Application configuration (no secrets)

### 5.1 Server `.env` (from last verified live deploy — not re-opened)

Documented in `docs/TEST_DEPLOYMENT.md` (verified 2026-12-01). Secrets are not repeated here.

| Key | Value (non-secret) |
| --- | --- |
| `APP_NAME` | SurajPlasticInd (staging template) |
| `APP_ENV` | `staging` |
| `APP_DEBUG` | `false` |
| `APP_URL` | `https://test.shopledgerapp.com` (staging template; live is `https://app.newsurajplastic.com`) |
| `APP_KEY` | Set (present; value not recorded) |
| `FORCE_HTTPS` | Not set in staging template (HSTS off unless enabled) |
| `SESSION_DRIVER` | `database` |
| `SESSION_SECURE_COOKIE` | `true` |
| `SESSION_DOMAIN` | unset / null (host-only cookie — correct) |
| `DB_CONNECTION` | `mysql` |
| `DB_HOST` | `localhost` / `127.0.0.1` |
| `DB_PORT` | `3306` |
| `DB_DATABASE` | `shopoqze_suraj_test` |
| `DB_USERNAME` | `shopoqze_suraj_testu` |
| `DB_PASSWORD` | **not recorded** |
| `CACHE_STORE` | `file` (staging template) |
| `QUEUE_CONNECTION` | `sync` |
| `MAIL_MAILER` | `log` (password-reset mail is not delivered off-server) |
| `MAIL_FROM_ADDRESS` | `hello@example.com` (`MAIL_MAILER=log`) |
| `VITE_APP_NAME` | `${APP_NAME}` (baked at `npm run build`) |

Local `.env` (Laragon only): `APP_ENV=local`, `APP_URL=http://localhost`, `DB_DATABASE=surajplasticind`, `DB_USERNAME=root`. It is **not** the hosting file.

### 5.2 Database

- Hosting MIS database: **`shopoqze_suraj_test`** (MySQL on localhost).
- Production Shop Ledger database name documented as `shopoqze_shopledger` — **do not touch**.
- This migration **must not** create a second database, run `migrate:fresh` / `db:wipe` / refresh / rollback, or copy data.
- Same files + same `.env` + same DB = same application on a new hostname.

### 5.3 Uploaded files and storage

- Laravel public disk: `storage/app/public` with `public/storage` symlink (`php artisan storage:link` already done on server).
- Test vhost exposes that via `test.shopledgerapp.com/storage` → symlink.
- No `Storage::store` / `storePublicly` upload code was found in `app/`. Current images are static files under `public/images/` (logo, factory banner, login photo).
- `config/filesystems.php` public URL is `APP_URL + '/storage'`. After `APP_URL` changes, any absolute storage URLs follow the new host. Relative `/storage/...` and `/images/...` stay same-origin.

### 5.4 Frontend / API / assets / PWA / email / cookies

| Surface | Current behaviour | Migration impact |
| --- | --- | --- |
| Frontend API | **No** `routes/api.php`. MIS uses Inertia same-origin POST/GET. | No separate API base URL to change. |
| Vite assets | `@vite` / `/build/assets/*` (relative). `vite.config.js` has no hardcoded host. | Works on any hostname that serves the same `public/build`. |
| `ASSET_URL` | Unset | Leave unset. |
| Website canonical / OG URL | `url()->current()` in `resources/views/website/layout.blade.php` | Follows the request host automatically. |
| Website staff login | `route('login')` (same host) | After split hosts, this must point at `https://app.newsurajplastic.com/login` (Phase 3, targeted change). |
| Hardcoded `test.shopledgerapp.com` in app PHP/JS | **None found** | Only docs, `.env.staging.example`, and deploy scripts. |
| Password reset links | Laravel default uses the **current request host** | Follows whichever host the user used. Queue/console would use `APP_URL`. Mailer is `log` today. |
| Session cookie | Host-only (`SESSION_DOMAIN` null), `Secure` on test | Keep host-only. Do **not** set `SESSION_DOMAIN=.newsurajplastic.com` (would leak MIS cookies onto the public site). |
| Auth redirects | `App\Support\AuthRedirect` (blocks `/sw.js` as intended URL) | Path-based; host-agnostic. |
| PWA / service worker | `GET /sw.js` is a **no-op** worker (`skipWaiting` only, no cache). No `manifest.json`. | Old browsers may still request `/sw.js`; keep the no-op. Do not register a real PWA in this migration. |
| HSTS | `FORCE_HTTPS` false → no HSTS header | Enable only after TLS is confirmed on the new hosts. |
| TrustProxies / CORS / Sanctum | No custom CORS/Sanctum. No REST API. | No change required for same-origin Inertia. |

Do **not** blindly replace every `test.shopledgerapp.com` string. Historical docs and the live test URL must remain until cutover is approved.

---

## 6. Does `public_html` already contain another website?

**Yes.** `/home/shopoqze/public_html` is the live Shop Ledger marketing site at https://shopledgerapp.com.

Rules for this migration:

- Do not overwrite, empty, or reuse `public_html`.
- Do not tick cPanel **Share document root** for `newsurajplastic.com` (that checkbox shares with the **primary** domain `shopledgerapp.com` → `public_html`).
- Leave `shopledgerapp.com` and `test.shopledgerapp.com` in place.

---

## 7. Can cPanel assign the same document root to a new subdomain?

Two different UI actions, with opposite safety:

| cPanel control | What it does | Verdict |
| --- | --- | --- |
| Checkbox **“Share document root”** (with `shopledgerapp.com`) | Forces `public_html` | **Unsafe. Do not use.** |
| Typing the **same custom document root path** as an existing domain | Two hostnames, one folder, no file copy | **Safe and correct** for the MIS, if the path is the Laravel public dir or the existing test bootstrap |

Namecheap shared cPanel on this account **already** uses a custom document root outside `public_html` (`/home/shopoqze/test.shopledgerapp.com`). That proves custom roots under the home directory are allowed.

**Preferred application document root** (what the user asked for):

```text
/home/shopoqze/repos/surajplasticind-test/public
```

**Proven fallback** (same application, no copy) if the UI rejects the nested `repos/.../public` path:

```text
/home/shopoqze/test.shopledgerapp.com
```

Sharing that fallback path with `app.newsurajplastic.com` is **not** “document-root sharing with `shopledgerapp.com`”. It is reuse of the existing test vhost folder so both hostnames serve the **same** Laravel app until the test hostname is retired.

---

## 8. Proposed production mapping (no file move)

Target URLs:

| Hostname | Purpose |
| --- | --- |
| `https://newsurajplastic.com` | Public factory website |
| `https://www.newsurajplastic.com` | Same public website |
| `https://app.newsurajplastic.com` | Factory MIS |
| `https://test.shopledgerapp.com` | Keep until owner approves teardown |

### 8.1 Application subdomain (Phase 2)

| Item | Value |
| --- | --- |
| Domain | `app.newsurajplastic.com` |
| Share document root with `shopledgerapp.com` | **No** |
| Document root (try first) | `/home/shopoqze/repos/surajplasticind-test/public` |
| Document root (fallback) | `/home/shopoqze/test.shopledgerapp.com` |
| PHP | Same as test domain: **8.3+** (currently 8.3.37) |
| Files / DB | Unchanged |

If document root is set to Laravel `public/`, the extra `build` / `images` / `storage` symlinks in the bootstrap folder are unnecessary for the new vhost (they remain for the test hostname).

### 8.2 Apex public website — do not use `public_html`

Recommended (still no second Laravel install):

1. Point `newsurajplastic.com` and `www.newsurajplastic.com` at the **same Laravel document root** as the app (preferred `.../public`, else the test bootstrap).
2. In Phase 3, add **host-based routing** (code change, additive):
   - Host `newsurajplastic.com` / `www.newsurajplastic.com` → public site at `/` (today’s `/website/*`).
   - Host `app.newsurajplastic.com` → MIS at `/` (login / dashboard).
   - Host `test.shopledgerapp.com` → current behaviour until cutover.

Without that Phase 3 routing, the apex `/` would show the MIS login, and the public site would remain at `/website`. That is a temporary fallback only.

### 8.3 What will not be done

- No second clone under `public_html` or `newsurajplastic.com/`.
- No database create/copy/migrate:fresh.
- No deletion of `test.shopledgerapp.com`.
- No overwrite of `public_html`.

---

## 9. Phase 5 Laravel host routing (done 10 Dec 2026)

cPanel document roots were already correct (apex, `www` alias, and `app` all use Laravel `public/`). `www` showed `/login` because every hostname ran the same MIS routes — not because the vhost pointed at the wrong folder. No cPanel remapping.

| Change | Value |
| --- | --- |
| Server `APP_URL` | `https://app.newsurajplastic.com` (`APP_KEY` and DB unchanged) |
| Server `PUBLIC_SITE_URL` | `https://newsurajplastic.com` |
| Server `SESSION_DOMAIN` | empty (host-only). Not `.newsurajplastic.com` |
| `www` | 301 to apex (`public/.htaccess` + `CanonicalPublicHost`) |
| Apex `/` | public factory website |
| Apex `/login` (and other MIS paths) | 301 to the same path on `app.` |
| App `/` | guest 302 → `/login` |
| Staff login footer | `https://app.newsurajplastic.com/login` |
| `FORCE_HTTPS` | left off (Namecheap SSL already 301s HTTP→HTTPS) |
| Vite rebuild | not required (asset URLs are relative) |

`MAIL_FROM_ADDRESS` still `hello@example.com`; `MAIL_MAILER` is `log`.

Rebuild of Vite assets is **not** required solely for a hostname change (asset URLs are relative). Rebuild only if `VITE_APP_NAME` should change.

---

## 10. Phase 4 SSL (done 10 Dec 2026)

Namecheap SSL plugin (account `yousaf4u`), **not** cPanel AutoSSL (`SSL::start_autossl_check` is denied on this account).

| Host | Certificate | SAN | Expires | HTTPS redirect |
| --- | --- | --- | --- | --- |
| `newsurajplastic.com` | Standard SSL (SSL.com / Sectigo DV) | `newsurajplastic.com`, `www.newsurajplastic.com` | 26 Jun 2027 | On (HTTP 301 → HTTPS) |
| `app.newsurajplastic.com` | Standard SSL (SSL.com DV) | `app.newsurajplastic.com` | 26 Jun 2027 | On (HTTP 301 → HTTPS) |
| `test.shopledgerapp.com` | Standard SSL (unchanged) | `test.shopledgerapp.com` | 17 Jun 2027 | On |

Verified against `198.54.114.248` (`curl --resolve`, `openssl s_client`): TLS 1.3, `ssl_verify_result=0`. HTTPS `/website` 200 on apex and www; `/up` and `/login` 200 on app; `/images/ns-logo.png` served; `https://test.shopledgerapp.com/up` still 200.

Apex `/` now serves the public factory website. Session cookies are host-only (`Secure`; no `domain=`).

---

## 11. Phase 2 execution order (manual; this agent does not have your cPanel session)

Cursor’s browser does **not** share cookies with the logged-in cPanel tab. Steps below are for the owner to perform. Wait for confirmation after each step.

1. **Read-only:** list existing cPanel domains and document roots (next action).
2. **Read-only:** confirm `public_html` still holds Shop Ledger; confirm test docroot files; test whether the Domains UI accepts `repos/surajplasticind-test/public`.
3. **DNS:** point `newsurajplastic.com` (and later `www` + `app`) at `198.54.114.248` — either switch nameservers to `dns1.namecheaphosting.com` / `dns2.namecheaphosting.com`, **or** keep BasicDNS and add A records. Do not do this until step 1–2 are confirmed.
4. Create `newsurajplastic.com` as an addon domain **without** sharing `public_html`.
5. Create `app.newsurajplastic.com` with the audited Laravel document root (or fallback bootstrap path).
6. MultiPHP 8.3 for the new vhosts.
7. AutoSSL after DNS.

---

## 12. Open questions for the owner

1. Confirm: **do not** put the factory site on `/home/shopoqze/public_html` (this audit says that would show Shop Ledger).
2. Confirm: public site on `newsurajplastic.com` should use the **same Laravel app** plus later host-based routing, not a copied static site.
3. DNS method: switch `newsurajplastic.com` nameservers to hosting DNS, or add A records on BasicDNS?
4. After step 1, paste the cPanel Domains table (domain + document root only; no passwords).

---

## 13. Live hosting inspection (10 Dec 2026)

Inspected via SSH as `shopoqze` (port 21098) and `uapi DomainInfo`. Cursor browser opened `https://server64.web-hosting.com:2083/` and received the **cPanel Login** page — that browser does not share the owner’s Chrome/Edge cookies. **No credentials were entered.** No domains were created.

### cPanel domain inventory (`uapi DomainInfo list_domains` + `domains_data`)

| Domain | Type | Document root | Notes |
| --- | --- | --- | --- |
| `shopledgerapp.com` | main | `/home/shopoqze/public_html` | Shop Ledger **marketing** HTML |
| `www.shopledgerapp.com` | alias of main | same | `www` → `public_html` symlink in home |
| `test.shopledgerapp.com` | sub | `/home/shopoqze/test.shopledgerapp.com` | New Suraj Plastic MIS bootstrap |
| `app.shopledgerapp.com` | sub | `/home/shopoqze/app.shopledgerapp.com` → `/home/shopoqze/shopledger-app/public` | **Different product** (Shop Ledger Laravel app). Do not reuse. |
| `newsurajplastic.com` | **not present** | — | Not an addon/parked/main domain |
| `www.newsurajplastic.com` | **not present** | — | |
| `app.newsurajplastic.com` | **not present** | — | |

Addon domains: **none**. Parked domains: **none**.

SSL installed (not self-signed) on: `shopledgerapp.com`, `app.shopledgerapp.com`, `test.shopledgerapp.com`, `newsurajplastic.com` (+ `www`), `app.newsurajplastic.com`.

### `public_html` contents (do not overwrite)

| Item | Detail |
| --- | --- |
| Title | `Shop Ledger — POS & Inventory Management System` |
| Files | `index.html` (51 KB, 17 Nov 2026), `images/`, `nc_assets/`, `cgi-bin/`, `.well-known/`, `.htaccess` |

**Decision (owner’s own rule: do not overwrite an existing website):** `newsurajplastic.com` must **not** use `/home/shopoqze/public_html`. Mapping there would serve Shop Ledger on the new hostname and share the primary vhost.

### Laravel (New Suraj Plastic) — verified on disk

| Role | Path |
| --- | --- |
| Project root | `/home/shopoqze/repos/surajplasticind-test` (`artisan`, `app/`, `public/`, `vendor/`, `.env`) |
| Laravel `public/` | `/home/shopoqze/repos/surajplasticind-test/public` (`index.php`, `.htaccess`, `build/`, `images/`, `storage` symlink) |
| Public disk | `public/storage` → `storage/app/public` |
| Test vhost | `/home/shopoqze/test.shopledgerapp.com` — `index.php` + `.htaccess` + symlinks `build`, `images`, `storage` |
| Factory public site | Laravel routes `/website/*`, not files in `public_html` |

### Server `.env` (non-secret only)

| Key | Value |
| --- | --- |
| `APP_NAME` | New Suraj Plastic Industry |
| `APP_ENV` | staging |
| `APP_DEBUG` | false |
| `APP_URL` | `https://app.newsurajplastic.com` |
| `PUBLIC_SITE_URL` | `https://newsurajplastic.com` |
| `DB_CONNECTION` / `DB_HOST` / `DB_PORT` | mysql / 127.0.0.1 / 3306 |
| `DB_DATABASE` | `shopoqze_suraj_test` |
| `SESSION_DRIVER` | database |
| `SESSION_DOMAIN` | empty (host-only; was `test.shopledgerapp.com`) |
| `SESSION_SECURE_COOKIE` | true |
| `MAIL_MAILER` | log |
| `CACHE_STORE` / `QUEUE_CONNECTION` | database |
| PHP CLI | 8.3.37 |

### DNS (section 13 snapshot; superseded)

At the start of this inspection, apex still parked at `192.64.119.182` and `www`/`app` were NXDOMAIN. **Current records are in §4** (A `@`/`www`/`app` → `198.54.114.248` on BasicDNS).

### cPanel API limitation

This cPanel build has **no** `Domain::create_domain` / `AddonDomain` UAPI module. Creating `newsurajplastic.com` and `app.newsurajplastic.com` **requires the cPanel Domains UI** after login.

---

## 14. Change log

| When | Action | Result |
| --- | --- | --- |
| 10 Dec 2026 | Read-only code/DNS audit | Document created. No writes. |
| 10 Dec 2026 | Opened Cursor browser → cPanel | Login page. Session not shared with Chrome. Stopped; no password entered. |
| 10 Dec 2026 | SSH + `uapi DomainInfo` / File listing | Live inventory above. No files, vhosts, DNS, or `.env` modified. Temporary inspect script removed from home. |
| 10 Dec 2026 | Cursor cPanel login | Owner confirmed Cursor browser login does not work; they are logged in via Chrome. Cursor cannot share Chrome cookies. |
| 10 Dec 2026 | SSH API probe | `uapi SubDomain addsubdomain` / `changedocroot` exist. `Domain::create_domain` and UAPI `AddonDomain` do **not**. `cpapi2 AddonDomain` cannot run in jailshell (`/usr/local/cpanel/cpanel` missing). Apex addon domain must be created in Chrome cPanel UI. |
| 10 Dec 2026 | Owner logged into Namecheap in Cursor browser | SSO **GO TO CPANEL** opened `server64.web-hosting.com:2083` as `shopoqze`. |
| 10 Dec 2026 | Advanced DNS (BasicDNS kept) | Removed `@` → `www` URL Redirect. Added A `@`, `www`, `app` → `198.54.114.248`. Left Email Forwarding + SPF TXT. Parking Page **OFF**. Nameservers still BasicDNS. |
| 10 Dec 2026 | cPanel Create Domain | `newsurajplastic.com` addon, docroot `/home/shopoqze/repos/surajplasticind-test/public`. Share document root **unchecked**. |
| 10 Dec 2026 | cPanel Create Domain | `app.newsurajplastic.com` subdomain, same Laravel `public/` docroot. Share **unchecked**. Force HTTPS **Off**. |
| 10 Dec 2026 | Verify (HTTP to `198.54.114.248`) | `app` `/` → 302 `/login`. `app` `/up` → 200. Apex `/website` → 200. `www` `/website` → 200. Cookies still `domain=test.shopledgerapp.com; secure` — login on new host needs Phase 5. `test.shopledgerapp.com/up` still 200. |
| 10 Dec 2026 | Namecheap SSL signed in as `yousaf4u` + Sync | StandardSSL **Active**: `newsurajplastic.com` (SAN includes `www`) and `app.newsurajplastic.com`, expiry 26 Jun 2027. HTTPS Redirect **On**. |
| 10 Dec 2026 | HTTPS verify (`--resolve` + openssl) | TLS 1.3, public CA trust (`ssl_verify=0`). HTTP 301 → HTTPS on all three names. `/website` 200 apex+www; `/up`+`/login` 200 on app. Test domain still 200. |
| 10 Dec 2026 | Host routing + `.env` | Root cause: `www` is ServerAlias of the addon, same Laravel `public/` as apex and `app`; no host split. Added `CanonicalPublicHost`, apex `/` website, `www`→apex 301, public MIS paths→`app`. `APP_URL` / `PUBLIC_SITE_URL` / empty `SESSION_DOMAIN`. No DB change. |
| 10 Dec 2026 | Live HTTPS re-verify | Apex `/` 200 factory site. `www` 301 apex. Apex `/login` 301 `app` `/login`. App `/` 302 `/login`. App `/login` 200. Host-only cookies. `test.shopledgerapp.com` `/up` and `/website` still 200. |
| 10 Dec 2026 | Production cleanup (code) | Removed MIS sidebar “Frontend Website”. Image cache headers + `?v=filemtime`. GitHub Actions workflow added (not yet run). Test domain **not** deleted. |
| 10 Dec 2026 | GitHub Actions deploy | `DEPLOY_SSH_KEY` set. First `master` run failed Inertia `js/pages` case on Linux. Published `config/inertia.php` `js/Pages`. Run [48494997997](https://github.com/yousafgitthub/SurajPlasticInd/actions/runs/48494997997) green: tests, rsync, `/up` + apex `/` + app `/login`. |
| 10 Dec 2026 | Retire test host | Removed cPanel subdomain `test.shopledgerapp.com`. Bootstrap folder kept. Authoritative DNS NXDOMAIN. `shopledgerapp.com` / `public_html` / Laravel repo / `.env` / DB unchanged. |

---

## 15. Chrome-only steps (Cursor cannot click your Chrome session)

Do **not** tick **Share document root**. That would attach the new hostname to `/home/shopoqze/public_html` (Shop Ledger).

Do **not** change nameservers. Current MX (`eforward*.registrar-servers.com`) and SPF TXT must stay on BasicDNS.

### A. cPanel (Chrome) — create the public domain

1. In the Chrome cPanel tab, top search box: type `Domains`.
2. Open **Domains** (list of domains).
3. Click **Create A New Domain**.
4. Domain: `newsurajplastic.com`
5. **Uncheck** “Share document root with `shopledgerapp.com`” / “Share document root (public_html)”.
6. Document Root: replace the default with exactly:

   `repos/surajplasticind-test/public`

   If the field is locked to start with `/home/shopoqze/`, keep that prefix and put `repos/surajplasticind-test/public` after it (final path must be `/home/shopoqze/repos/surajplasticind-test/public`).
7. Leave **Force HTTPS Redirect** **Off**.
8. Submit / Create.
9. If cPanel rejects the nested `repos/.../public` path, stop and tell me. Do **not** fall back to `public_html`. The safe fallback is `test.shopledgerapp.com` (existing Laravel bootstrap, same app, no copy).

### B. cPanel (Chrome) — create the application subdomain

1. **Create A New Domain** again.
2. Domain: `app.newsurajplastic.com`
3. **Uncheck** share document root.
4. Document Root: same as above — `repos/surajplasticind-test/public`
5. Force HTTPS **Off**.
6. Submit.

### C. Namecheap Advanced DNS (Chrome) — point A records only

Open **namecheap.com** (not cPanel) → **Domain List** → **newsurajplastic.com** → **Manage** → **Advanced DNS**.

| Action | Type | Host | Value | TTL |
| --- | --- | --- | --- | --- |
| **Edit** existing A (now parking `192.64.119.182`) | A | `@` | `198.54.114.248` | Automatic |
| **Add** | A | `www` | `198.54.114.248` | Automatic |
| **Add** | A | `app` | `198.54.114.248` | Automatic |

Do **not** delete MX records (`eforward1`–`eforward5`). Do **not** delete the SPF TXT (`v=spf1 include:spf.efwd.registrar-servers.com ~all`). Do **not** switch to `dns1.namecheaphosting.com` unless you also recreate those mail records.

Reply **“domains created”** (and whether DNS was updated). I will verify document roots over SSH, fix docroot with `changedocroot` if needed, then AutoSSL after DNS resolves.

---

## Safety rules (this migration)

- Audit first; change only after approval.
- Never `migrate:fresh`, `db:wipe`, `migrate:refresh`, reset, or truncate.
- Do not modify or recreate the database.
- Do not delete or overwrite existing files; do not move the application.
- Do not remove `test.shopledgerapp.com` until explicit approval after verification.
- Keep changes minimal and additive.
