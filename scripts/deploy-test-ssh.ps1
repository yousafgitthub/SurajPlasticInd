# SurajPlasticInd — deploy master + Vite build to test.shopledgerapp.com (from Windows).
# Does NOT touch production (shopledgerapp.com / public_html).
#
# Usage (from repo root):
#   .\scripts\deploy-test-ssh.ps1
#   .\scripts\deploy-test-ssh.ps1 -SkipBuild
#   .\scripts\deploy-test-ssh.ps1 -SshKey "$env:USERPROFILE\.ssh\deploy_gym_ed25519"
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

$sshBase = @('-p', $SshPort, '-i', $SshKey, '-o', 'BatchMode=yes', "${SshUser}@${SshHost}")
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
& scp @('-P', $SshPort, '-i', $SshKey, '-o', 'BatchMode=yes', $zipPath, "${SshUser}@${SshHost}:${RemoteZip}")
if ($LASTEXITCODE -ne 0) { throw 'scp upload failed' }

Write-Host '==> Git pull on server'
Invoke-Ssh "bash -lc 'cd $RemoteRepo && git checkout -- public/build.zip 2>/dev/null || true && git fetch origin && git checkout master && git pull origin master && git rev-parse --short HEAD'"

Write-Host '==> Extract Vite assets'
# unzip may exit 1 on Windows-style path warnings; verify manifest afterward.
Invoke-Ssh @"
bash -lc 'cd $RemoteRepo && rm -rf public/build && mkdir -p public/build && unzip -o $RemoteZip -d public/build >/dev/null || true; test -f public/build/manifest.json'
"@

Write-Host '==> Composer + Artisan (test DB only)'
Invoke-Ssh "bash -lc 'cd $RemoteRepo && composer install --no-dev --optimize-autoloader --no-interaction && php artisan migrate --force && php artisan config:clear && php artisan view:clear && php artisan route:clear && php artisan config:cache && php artisan route:cache && php artisan view:cache'"

Write-Host '==> Test docroot symlinks (build, images, storage)'
$docroot = '/home/shopoqze/test.shopledgerapp.com'
$public = '/home/shopoqze/repos/surajplasticind-test/public'
Invoke-Ssh "bash -lc 'rm -rf $docroot/build && ln -sfn $public/build $docroot/build && ln -sfn $public/images $docroot/images && ln -sfn $public/storage $docroot/storage && ls -la $docroot'"

Write-Host '==> Smoke check'
$manifest = & curl.exe -sI 'https://test.shopledgerapp.com/build/manifest.json' 2>$null
$manifest | Select-String -Pattern 'HTTP|last-modified' | ForEach-Object { Write-Host $_.Line.Trim() }

Write-Host ''
Write-Host 'Done. Open https://test.shopledgerapp.com (hard refresh: Ctrl+F5).'