#!/usr/bin/env bash
# Paste into cPanel → Terminal (repo will be cloned first). Safe for TEST DB only.
# Prerequisites (cPanel UI): subdomain test.shopledgerapp.com, docroot → $HOME/repos/surajplasticind-test/public
# PHP 8.3+ for test domain, MySQL DB + user created, .env filled from .env.staging.example
set -euo pipefail

HOME_DIR="${HOME:-/home/shopoqze}"
APP_DIR="$HOME_DIR/repos/surajplasticind-test"
REPO="https://github.com/yousafgitthub/SurajPlasticInd.git"

mkdir -p "$HOME_DIR/repos"
if [[ ! -d "$APP_DIR/.git" ]]; then
  git clone "$REPO" "$APP_DIR"
fi
cd "$APP_DIR"
git fetch origin
git checkout master
git pull origin master
git rev-parse --short HEAD

if [[ ! -f .env ]]; then
  cp .env.staging.example .env
  echo "Edit .env with test DB password, then run: php artisan key:generate"
  exit 1
fi

php -v
composer install --no-dev --optimize-autoloader
php artisan key:generate --force 2>/dev/null || true
php artisan migrate --force
php artisan storage:link 2>/dev/null || true
chmod -R ug+rwx storage bootstrap/cache

if command -v npm >/dev/null 2>&1; then
  npm ci
  npm run build
else
  echo "WARN: npm missing — upload public/build from local machine"
fi

php artisan config:cache
php artisan route:cache
php artisan view:cache

echo "Deploy complete. Open https://test.shopledgerapp.com/setup"