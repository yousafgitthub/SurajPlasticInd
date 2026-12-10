# Production deployment — New Suraj Plastic

**Date:** 10 December 2026  
**GitHub:** `https://github.com/yousafgitthub/SurajPlasticInd` (`master` is production)

This document is the source of truth for deploying the live factory website and MIS. It does **not** replace historical notes in `docs/TEST_DEPLOYMENT.md` or the domain cutover log in `docs/DOMAIN_MIGRATION_NEWSURAJPLASTIC.md`.

---

## 1. Domain structure

| Role | URL | Document root |
| --- | --- | --- |
| Public factory website | `https://newsurajplastic.com` | `/home/shopoqze/repos/surajplasticind-test/public` |
| `www` | `https://www.newsurajplastic.com` | Same folder; 301 to apex |
| Factory MIS | `https://app.newsurajplastic.com` | Same Laravel `public/` |
| Shop Ledger marketing (unrelated) | `https://shopledgerapp.com` | `/home/shopoqze/public_html` — **do not overwrite** |
| Retired test host | `test.shopledgerapp.com` | cPanel subdomain removed 10 Dec 2026. Bootstrap folder `/home/shopoqze/test.shopledgerapp.com` kept. Authoritative DNS is NXDOMAIN. Laravel repo and database untouched. |

The public site and the MIS are **one Laravel application**. Apex `/` is the factory website; MIS login is `https://app.newsurajplastic.com/login`.

---

## 2. Production server paths

| Item | Path |
| --- | --- |
| cPanel user | `shopoqze` on `server64.web-hosting.com` |
| SSH | `shopoqze@198.54.114.248` port **21098** (port 22 often times out) |
| Laravel root | `/home/shopoqze/repos/surajplasticind-test` |
| Web document root | `/home/shopoqze/repos/surajplasticind-test/public` |
| Uploads | `storage/app/public` via `public/storage` symlink |
| Public photos | `public/images/` |
| PHP CLI | 8.3.37 (`/usr/local/bin/php`) |
| Composer | 2.9.x (`/home/shopoqze/bin/composer`) |
| Git | 2.56 (`origin` = GitHub `SurajPlasticInd`) |
| Node/npm on host | **Not installed** — Vite builds run in GitHub Actions or on a developer machine |

Live `.env` (non-secret): `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=https://app.newsurajplastic.com`, `PUBLIC_SITE_URL=https://newsurajplastic.com`, `DB_DATABASE=shopoqze_surajplastic_prod`, `DB_USERNAME=shopoqze_nsp_prod`, `SESSION_DOMAIN` empty, `SESSION_SECURE_COOKIE=true`, `MAIL_MAILER=log`. **Never commit or overwrite `.env`.** The unused test database is `shopoqze_suraj_test` (do not delete until separately approved).

---

## 3. Image caching policy

| Asset | Cache | Busting |
| --- | --- | --- |
| `/build/*` (Vite hashed JS/CSS) | `Cache-Control: public, max-age=31536000, immutable` | New hash in the filename on each build |
| `/images/*` (logo, factory photos) | `Cache-Control: public, max-age=31536000` | `?v=<filemtime>` from `App\Support\VersionedAsset` |
| HTML / Inertia / form POST | Laravel `no-cache` (not immutable) | n/a |
| `public/storage` uploads | Same image headers if served as files | Replace the file; `filemtime` changes if a view uses `VersionedAsset` |

Hero image uses `fetchpriority="high"`. Below-the-fold images use `loading="lazy"` and explicit width/height. Existing JPEGs/PNG are kept (no WebP conversion of factory photographs).

Replacing `public/images/ns-logo.png` (same path) updates `filemtime`, so the next HTML response points at a new `?v=` and browsers fetch the new file.

---

## 4. GitHub Actions workflow

File: `.github/workflows/deploy-production.yml`

Trigger: **push to `master` only**. Concurrency group `production-deploy` (does not cancel an in-flight deploy).

Steps:

1. Checkout
2. PHP 8.3 + Node 20
3. `composer install` (CI, includes test tools)
4. `npm ci` + `npm run build`
5. `php artisan test` (sqlite `:memory:` from `phpunit.xml`)
6. `rsync` application files over SSH (excludes `.env` and `storage/app`)
7. `rsync --delete` of `public/build/` only
8. Remote `composer install --no-dev` and `optimize:clear` / `config:cache` / `route:cache` / `view:cache`
9. HTTP checks: `/up`, public `/`, app `/login`

**Migrations are not run.** Additive migrations need a separate, approved command.

### Required GitHub Secrets (names only)

| Secret | Purpose |
| --- | --- |
| `DEPLOY_SSH_KEY` | Private key whose **public** half is in `~/.ssh/authorized_keys` on the host |

Host, port, user, and path are in the workflow file (already public from DNS/cPanel). Do not put the private key, `.env`, or database password in the workflow file.

`DEPLOY_SSH_KEY` is set. First green production run: [48494997997](https://github.com/yousafgitthub/SurajPlasticInd/actions/runs/48494997997) (`e5983cf`). Inertia tests require `config/inertia.php` `pages.paths` = `resources/js/Pages` (Linux is case-sensitive; the package default `js/pages` fails on GitHub Actions).

---

## 5. Deployment process

1. Merge or commit on `master`.
2. GitHub Actions runs tests and the Vite build.
3. On success, files sync to the existing Laravel root (no second copy, no `public_html`).
4. Server Composer + Laravel caches refresh.
5. Check the Actions log and the live URLs.

### Manual fallback

`.\scripts\deploy-production-ssh.ps1` (Windows, existing deploy key):

1. `npm run build` locally
2. `git pull` on the server (`origin/master` must already contain the commit)
3. Upload `public/build`
4. `composer install --no-dev` + cache commands
5. Smoke `https://app.newsurajplastic.com/up` and `https://newsurajplastic.com/`

Do **not** use `scripts/deploy-test-ssh.ps1` for production (it still targets the test vhost and runs `migrate --force`).

---

## 6. Rollback

1. In GitHub, identify the last good `master` commit.
2. `git revert` or reset **only if the owner explicitly requests a force-push** (do not force-push `master` by default). Safer: revert commit and push.
3. Re-run the workflow, or on the server: `git fetch && git checkout <good-sha>` then restore `public/build` from that release and re-run Composer + caches.
4. Confirm `.env` and `storage/app` were not overwritten.

---

## 7. How to verify a deployment

- GitHub Actions job is green.
- `https://newsurajplastic.com` — factory homepage (not MIS login).
- `https://www.newsurajplastic.com` — 301 to apex.
- `https://app.newsurajplastic.com/login` — MIS sign-in.
- `https://app.newsurajplastic.com/up` — application up.
- Logo / hero / gallery images load; repeat visit should use disk cache (`?v=` unchanged).
- After replacing a file in `public/images/`, HTML `?v=` changes and the new file appears.
- `storage/app/public` files still exist.
- `storage/logs/laravel.log` has no new 500s.
- MIS sidebar has **Website Enquiries** but not **Frontend Website**.

---

## 8. Namecheap hosting limitations

- Shared LiteSpeed; jailshell SSH on port 21098.
- No Node/npm on the account — never `npm run build` on the server.
- cPanel Git Version Control API is not available (`VersionControl::list` missing). Git CLI in the repo path is enough.
- Do not point new hosts at `/home/shopoqze/public_html` (Shop Ledger).
- Disk is shared with other sites on the account; do not `migrate:fresh`, `db:wipe`, or delete `public_html`.
- AutoSSL API is denied; certificates are Namecheap StandardSSL.

---

## 9. Test-domain retirement

Retired 10 Dec 2026 after a green GitHub Actions deploy and live checks of apex, `www`, and `app`.

- Removed the cPanel subdomain `test.shopledgerapp.com` (document root folder **not** deleted).
- Zone Editor has no `test` records; hosting DNS lookup returns NXDOMAIN (local resolvers may cache the old A record for a few minutes).
- Left Shop Ledger (`shopledgerapp.com` / `public_html` / `app.shopledgerapp.com`) alone.
- Left Laravel repo `/home/shopoqze/repos/surajplasticind-test`, `.env`, and the database in place.
