"""Path resolution helpers supporting Dev Mode, Portable Mode, and PyInstaller bundles."""

from __future__ import annotations

import os
import sys
from pathlib import Path

APP_NAME = "AntigravityDevTools"


def is_frozen() -> bool:
    """Return True when running inside a PyInstaller bundle."""
    return getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS")


def get_base_dir() -> Path:
    """Return the root directory containing bundled read-only assets."""
    if is_frozen():
        return Path(sys._MEIPASS)  # type: ignore[attr-defined]
    return Path(__file__).resolve().parent.parent


def get_resource_path(*parts: str) -> Path:
    """Resolve a path relative to the bundled application root."""
    return get_base_dir().joinpath(*parts)


def get_frontend_dist_dir() -> Path:
    """Return the built frontend dist directory."""
    return get_resource_path("frontend", "dist")


def get_data_dir() -> Path:
    """Return the persistent user data directory (portable folder if enabled, else %APPDATA%)."""
    if is_frozen():
        exe_dir = Path(sys.executable).resolve().parent
    else:
        exe_dir = Path(__file__).resolve().parent.parent

    # Optional portable mode: create a `portable.flag` file or `data` folder next to exe
    portable_flag = exe_dir / "portable.flag"
    if portable_flag.exists():
        data_dir = exe_dir / "data"
        data_dir.mkdir(parents=True, exist_ok=True)
        return data_dir

    appdata = os.environ.get("APPDATA")
    if appdata:
        data_dir = Path(appdata) / APP_NAME
    else:
        data_dir = Path.home() / f".{APP_NAME}"
    data_dir.mkdir(parents=True, exist_ok=True)
    return data_dir
