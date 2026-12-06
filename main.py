"""Desktop entrypoint for Antigravity Dev Tools — Centralized Project Manager."""

from __future__ import annotations

import argparse
import os
import socket
import sys
import threading
import time
import urllib.request

import uvicorn

from backend.api import create_app, set_webview_window
from backend.config_store import LocalStore
from backend.paths import get_frontend_dist_dir


def find_free_port(preferred: int = 18420) -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        try:
            sock.bind(("127.0.0.1", preferred))
            return preferred
        except OSError:
            sock.bind(("127.0.0.1", 0))
            return int(sock.getsockname()[1])


def wait_for_server(url: str, timeout: float = 10.0) -> bool:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1.0) as resp:
                if resp.status == 200:
                    return True
        except Exception:
            time.sleep(0.1)
    return False


def main() -> None:
    if sys.stdout is None:
        sys.stdout = open(os.devnull, "w", encoding="utf-8")
    if sys.stderr is None:
        sys.stderr = open(os.devnull, "w", encoding="utf-8")

    parser = argparse.ArgumentParser(description="Antigravity Dev Tools — Centralized Project Manager")
    parser.add_argument("--dev", action="store_true", help="Load Vite dev server at http://localhost:5173")
    parser.add_argument("--api-only", action="store_true", help="Run FastAPI backend only without PyWebView")
    parser.add_argument("--port", type=int, default=18420, help="Backend HTTP port")
    args = parser.parse_args()

    store = LocalStore()
    app = create_app(store)
    port = args.port if args.api_only else find_free_port(args.port)

    if args.api_only:
        uvicorn.run(app, host="127.0.0.1", port=port, log_level="info")
        return

    server_config = uvicorn.Config(app, host="127.0.0.1", port=port, log_level="warning")
    server = uvicorn.Server(server_config)
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()

    wait_for_server(f"http://127.0.0.1:{port}/api/health")

    import webview

    if args.dev:
        target_url = "http://localhost:5173"
    else:
        dist_dir = get_frontend_dist_dir()
        if not (dist_dir / "index.html").exists():
            raise RuntimeError(
                f"Frontend bundle not found at {dist_dir}. Run `npm run build` inside frontend/ first or launch with --dev."
            )
        target_url = f"http://127.0.0.1:{port}"

    window = webview.create_window(
        title="Antigravity Dev Tools — Centralized Project Manager",
        url=target_url,
        width=1380,
        height=860,
        min_size=(1120, 700),
        background_color="#050507",
        text_select=True,
    )
    set_webview_window(window)

    webview.start(debug=args.dev)
    server.should_exit = True


if __name__ == "__main__":
    main()
