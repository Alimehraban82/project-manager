# Dev Mode launcher: runs FastAPI backend + Vite HMR dev server + PyWebView desktop window
$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

if (-not (Test-Path "$Root\frontend\node_modules")) {
    Write-Host "Installing frontend dependencies..." -ForegroundColor Cyan
    Push-Location "$Root\frontend"
    npm install
    Pop-Location
}

Write-Host "Starting Vite dev server (http://127.0.0.1:5173)..." -ForegroundColor Cyan
$viteProc = Start-Process -FilePath "npm" -ArgumentList "run", "dev" -WorkingDirectory "$Root\frontend" -PassThru -NoNewWindow

try {
    Start-Sleep -Seconds 2
    Write-Host "Launching Antigravity Dev Tools (PyWebView + FastAPI Dev Mode)..." -ForegroundColor Green
    python "$Root\main.py" --dev
}
finally {
    if ($viteProc -and -not $viteProc.HasExited) {
        Stop-Process -Id $viteProc.Id -Force -ErrorAction SilentlyContinue
    }
}
