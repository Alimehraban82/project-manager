"""Native Windows desktop actions: folder picker, VS Code, Explorer, Terminal."""

from __future__ import annotations

import os
import shutil
import subprocess
from pathlib import Path
from typing import Any


def pick_folder_dialog(
    webview_window: Any = None,
    title: str = "Select Folder",
    initial_dir: str = "",
) -> str | None:
    """Open a native Windows folder picker dialog safely from PyWebView or Tkinter fallback."""
    start_dir = initial_dir if initial_dir and Path(initial_dir).exists() else str(Path.home())

    if webview_window is not None:
        try:
            import webview

            dialog_type = getattr(webview, "FileDialog", None)
            folder_const = dialog_type.FOLDER if dialog_type else webview.FOLDER_DIALOG
            result = webview_window.create_file_dialog(
                folder_const,
                directory=start_dir,
                allow_multiple=False,
            )
            if result and len(result) > 0:
                return str(Path(result[0]))
            return None
        except Exception:
            pass

    # Fallback for headless browser dev mode
    try:
        import tkinter as tk
        from tkinter import filedialog

        root = tk.Tk()
        root.withdraw()
        root.attributes("-topmost", True)
        selected = filedialog.askdirectory(title=title, initialdir=start_dir, mustexist=False)
        root.destroy()
        return str(Path(selected)) if selected else None
    except Exception:
        return None


def open_in_explorer(folder_path: str) -> None:
    """Open folder in Windows File Explorer."""
    target = Path(folder_path)
    if not target.exists():
        raise FileNotFoundError(f"Path does not exist: {folder_path}")
    subprocess.Popen(["explorer", str(target)])


def open_in_vscode(folder_path: str) -> None:
    """Open folder in VS Code."""
    target = Path(folder_path)
    if not target.exists():
        raise FileNotFoundError(f"Path does not exist: {folder_path}")

    code_bin = shutil.which("code")
    if code_bin:
        subprocess.Popen([code_bin, str(target)], shell=code_bin.lower().endswith(".cmd"))
        return

    candidates = [
        Path(os.environ.get("LOCALAPPDATA", "")) / "Programs" / "Microsoft VS Code" / "Code.exe",
        Path(os.environ.get("PROGRAMFILES", "")) / "Microsoft VS Code" / "Code.exe",
    ]
    for cand in candidates:
        if cand.exists():
            subprocess.Popen([str(cand), str(target)])
            return

    raise FileNotFoundError("VS Code executable ('code') was not found on PATH or standard install locations.")


def open_in_terminal(folder_path: str) -> None:
    """Open folder in Windows Terminal or PowerShell."""
    target = Path(folder_path)
    if not target.exists():
        raise FileNotFoundError(f"Path does not exist: {folder_path}")

    wt_bin = shutil.which("wt")
    if wt_bin:
        subprocess.Popen([wt_bin, "-d", str(target)])
        return

    escaped = str(target).replace("'", "''")
    subprocess.Popen(
        [
            "powershell.exe",
            "-NoExit",
            "-Command",
            f"Set-Location -LiteralPath '{escaped}'",
        ],
        creationflags=subprocess.CREATE_NEW_CONSOLE,
    )
