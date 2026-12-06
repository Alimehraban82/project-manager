# Build standalone Windows .exe using Vite + PyInstaller
$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

Write-Host "[1/3] Building React/Vite production bundle..." -ForegroundColor Cyan
Push-Location "$Root\frontend"
if (-not (Test-Path "node_modules")) {
    npm ci
    if ($LASTEXITCODE -ne 0) { throw "npm ci failed" }
}
npm run build
if ($LASTEXITCODE -ne 0) { throw "Frontend build failed" }
Pop-Location

Write-Host "[2/3] Packaging standalone Windows .exe with PyInstaller..." -ForegroundColor Cyan
python -m PyInstaller --noconfirm --clean "$Root\antigravity_pm.spec"
if ($LASTEXITCODE -ne 0) { throw "PyInstaller build failed" }

Write-Host "[3/3] Done! Executable created at:" -ForegroundColor Green
Write-Host "  $Root\dist\DevVault.exe" -ForegroundColor Yellow
