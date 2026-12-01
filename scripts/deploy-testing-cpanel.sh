#!/usr/bin/env bash
# SurajPlasticInd — pull master and refresh staging (run from repo root on cPanel SSH/Terminal).
# Usage: ./scripts/deploy-testing-cpanel.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "==> Branch master"
git fetch origin
git checkout master
git pull origin master
git rev-parse --short HEAD

echo "==> Composer"
composer install --no-dev --optimize-autoloader

if command -v npm >/dev/null 2>&1; then
  echo "==> Frontend build"
  npm ci
  npm run build
else
  echo "==> npm not found — ensure public/build exists (built elsewhere)"
fi

echo "==> Artisan"
php artisan migrate --force
php artisan storage:link 2>/dev/null || true
php artisan config:cache
php artisan route:cache
php artisan view:cache

echo "==> Done"