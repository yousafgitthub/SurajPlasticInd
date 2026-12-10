# Manual fallback deploy to Namecheap (same live app as GitHub Actions).
# Requires master to already be on origin. Does NOT overwrite .env, storage, or the DB.
# Does NOT run migrations.
#
# Usage (from repo root):
#   .\scripts\deploy-production-ssh.ps1
#   .\scripts\deploy-production-ssh.ps1 -SkipBuild
#
param(
    [string] $SshHost = '198.54.114.248',
    [int] $SshPort = 21098,
    [string] $SshUser = 'shopoqze',
    [string] $SshKey = "$env:USERPROFILE\.ssh\deploy_gym_ed25519",
    [string] $RemoteRepo = '~/repos/surajplasticind-test',
    [string] $RemoteZip = '~/deploy-build-latest.zip',
    [switch] $SkipBuild
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path "$Root\artisan")) {
    throw "Run from SurajPlasticInd repo (artisan not found)."
}
if (-not (Test-Path $SshKey)) {
    throw "SSH key not found: $SshKey"
}

$sshBase = @('-p', "$SshPort", '-i', $SshKey, '-o', 'BatchMode=yes', "${SshUser}@${SshHost}")
$buildDir = Join-Path $Root 'public\build'
$deployDir = Join-Path $Root 'deploy'
$zipPath = Join-Path $deployDir 'build-latest.zip'

function Invoke-Ssh([string] $RemoteCommand) {
    & ssh @sshBase $RemoteCommand
    if ($LASTEXITCODE -ne 0) {
        throw "SSH failed (exit $LASTEXITCODE): $RemoteCommand"
    }
}

Set-Location $Root

if (-not $SkipBuild) {
    Write-Host '==> npm run build'
    & npm run build
    if ($LASTEXITCODE -ne 0) { throw 'npm run build failed' }
}

if (-not (Test-Path (Join-Path $buildDir 'manifest.json'))) {
    throw "Missing $buildDir\manifest.json — run npm run build first."
}

Write-Host '==> Zip public/build'
New-Item -ItemType Directory -Force -Path $deployDir | Out-Null
if (Test-Path $zipPath) { Remove-Item -Force $zipPath }
Compress-Archive -Path (Join-Path $buildDir '*') -DestinationPath $zipPath -Force

Write-Host '==> Upload build zip'
& scp @('-P', "$SshPort", '-i', $SshKey, '-o', 'BatchMode=yes', $zipPath, "${SshUser}@${SshHost}:${RemoteZip}")
if ($LASTEXITCODE -ne 0) { throw 'scp upload failed' }

Write-Host '==> Git pull on server'
Invoke-Ssh "bash -lc 'cd $RemoteRepo && git fetch origin && git checkout master && git pull origin master && git rev-parse --short HEAD'"

Write-Host '==> Extract Vite assets'
Invoke-Ssh @"
bash -lc 'cd $RemoteRepo && rm -rf public/build && mkdir -p public/build && unzip -o $RemoteZip -d public/build >/dev/null || true; test -f public/build/manifest.json'
"@

Write-Host '==> Composer + caches (no migrate)'
Invoke-Ssh "bash -lc 'cd $RemoteRepo && composer install --no-dev --optimize-autoloader --no-interaction && php artisan optimize:clear && php artisan config:cache && php artisan route:cache && php artisan view:cache'"

Write-Host '==> Smoke check'
curl.exe -sS -o NUL -w "app /up %{http_code}`n" --max-time 20 "https://app.newsurajplastic.com/up"
curl.exe -sS -o NUL -w "public / %{http_code}`n" --max-time 20 "https://newsurajplastic.com/"
curl.exe -sS -o NUL -w "app /login %{http_code}`n" --max-time 20 "https://app.newsurajplastic.com/login"

Write-Host 'Done. Production is app.newsurajplastic.com + newsurajplastic.com'
