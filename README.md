# Antigravity Dev Tools — Centralized Project Manager

A 100% offline-first Windows desktop application for scanning, organizing, safely copying, tracking, backing up, and launching local developer, 3D, design, and university projects.

Built with **Python (FastAPI + PyWebView)** and **React + TypeScript + Vite**, designed to package cleanly into a single standalone Windows `.exe` via **PyInstaller** with zero external/cloud dependencies.

---

## Key Features

- **100% Local & Offline:** Zero external APIs or cloud services. Project type detection runs via local filesystem heuristics (`package.json`, `requirements.txt` / `.py`, `.blend`, `Cargo.toml`, `go.mod`, `.csproj`, academic/course files & keywords, etc.).
- **Persistent Local Config & Database:** Stored in `%APPDATA%\AntigravityDevTools\` (`config.json` + `projects.db` SQLite). Create an empty `portable.flag` file beside the app/exe to store `data/` portably in the application folder instead.
- **System Scanner:** Select drives or custom folders (via native Windows Folder Picker) to detect projects with exact **Original Path**, folder size, file count, category suggestion, and tech tags.
- **Non-Destructive Safe Copy:** Original projects are never moved or deleted. Confirmed projects are copied into your chosen Destination Workspace organized cleanly by category (`Personal`, `University`, `Other`, or custom categories) with sanitized folder names.
- **Smart Sync / Change Detection:** Compares timestamps, sizes, and SHA-256 hashes between Original Path and Copied Path, highlighting modified/added files and letting you sync updates with one click.
- **Two-State Progress Tracking:** Strictly `In Progress` (`نیمه‌تمام`) and `Ready / Completed` (`آماده / تمام‌شده`) with single-click toggle and summary filter cards.
- **One-Click In-Folder ZIP Backup:** Creates timestamped archives (e.g., `Cafe_B2B_Backup_2026-11-29.zip`) directly inside each project's folder (or `Backups/` subfolder), with a toggleable exclusion filter for `node_modules`, `.venv`, `__pycache__`, `.git`, `dist`, `build`, etc.
- **Quick Actions & Notes:** One-click launch in **VS Code**, **Windows File Explorer**, or **Windows Terminal / PowerShell**, plus persistent Quick Notes per project.
- **True Black Glassmorphism + Light Mode & EN/FA RTL:** Launches by default in True Black Dark Mode (`#050507`) and English (`EN`), with instant toggles to Alabaster Light Mode (`#F5F7FA`) and Persian (`FA`) with full RTL layout flip (`Vazirmatn` font).

---

## Project Structure

```text
project manager/
├── main.py                  # Desktop entrypoint (FastAPI + PyWebView)
├── antigravity_pm.spec      # PyInstaller spec bundling frontend/dist
├── build_exe.ps1            # Build script for standalone Windows .exe
├── run_dev.ps1              # Dev mode launcher (Vite HMR + PyWebView)
├── requirements.txt         # Python dependencies
├── backend/
│   ├── paths.py             # PyInstaller-safe resource & AppData/portable paths
│   ├── config_store.py      # config.json & SQLite projects/backups store
│   ├── scanner.py           # Offline drive/folder scanner & project heuristics
│   ├── workspace_ops.py     # Safe copy, SHA-256 smart sync, in-folder ZIP backup
│   ├── system_actions.py    # Native folder picker, VS Code, Explorer, Terminal
│   └── api.py               # FastAPI REST endpoints + static SPA serving
├── frontend/
│   ├── package.json
│   ├── vite.config.ts
│   └── src/
│       ├── App.tsx
│       ├── api.ts
│       ├── i18n.ts          # Full EN & FA translations
│       ├── styles/theme.css # True Black Glassmorphism, Light Mode & RTL CSS
│       └── components/
└── tests/
    └── test_core.py         # Automated scanner, sync, ZIP & API tests
```

---

## Running in Dev Mode

### Prerequisites
- Python 3.11+ (`pip install -r requirements.txt`)
- Node.js 18+ & npm (`cd frontend && npm install`)

### Option A: One-Command Dev Launcher (Recommended)
```powershell
.\run_dev.ps1
```
This starts the Vite dev server (`http://127.0.0.1:5173`) with hot module reload and launches the native PyWebView window pointing to it while FastAPI serves `/api/*`.

### Option B: Manual Two-Terminal Dev Mode
Terminal 1 (Frontend Vite HMR):
```powershell
cd frontend
npm run dev
```

Terminal 2 (Backend + Desktop Window):
```powershell
python main.py --dev
```
*(Or run `python main.py --api-only` if you want to inspect the UI in a regular browser at `http://127.0.0.1:5173`.)*

---

## Building the Standalone Windows `.exe`

Run the automated build script from PowerShell:
```powershell
.\build_exe.ps1
```

Or run the two steps manually:
```powershell
cd frontend
npm run build
cd ..
python -m PyInstaller --noconfirm --clean antigravity_pm.spec
```

The standalone executable will be generated at:
```text
dist\AntigravityProjectManager.exe
```

---

## Running Tests

```powershell
python -m unittest discover -s tests -v
```
