"""Persistent local configuration (config.json) and SQLite project store."""

from __future__ import annotations

from contextlib import closing
import json
import sqlite3
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from backend.paths import get_data_dir

DEFAULT_EXCLUDED_FOLDERS = [
    "node_modules",
    ".venv",
    "venv",
    "env",
    "__pycache__",
    ".git",
    "dist",
    "build",
    ".next",
    ".nuxt",
    ".cache",
    "target",
    ".pytest_cache",
    ".mypy_cache",
]

DEFAULT_CONFIG: dict[str, Any] = {
    "onboarding_completed": False,
    "scan_formats": [".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".pdf", ".odt", ".ods", ".py", ".js", ".jsx", ".ts", ".tsx", ".html", ".css", ".java", ".cs", ".sln", ".csproj", ".c", ".cpp", ".h", ".rs", ".go", ".php", "package.json", "requirements.txt", "pyproject.toml", "pom.xml", "cargo.toml", "go.mod", ".blend", ".max", ".fbx", ".obj", ".ma", ".mb", ".c4d", ".3ds", ".psd", ".ai", ".fig", ".aep", ".prproj", ".uproject", "project.godot", ".ipynb", ".onnx", ".safetensors", ".gguf", ".pt", ".pth", ".h5", ".keras", ".tflite"],
    "theme": "dark",
    "language": "en",
    "destination_path": "",
    "backup_exclude_heavy": True,
    "backup_use_subfolder": True,
    "excluded_folders": list(DEFAULT_EXCLUDED_FOLDERS),
    "scan_max_depth": 4,
    "last_scan_paths": [],
    "custom_categories": ["Personal", "Other"],
    "default_view_mode": "compact",
}


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class LocalStore:
    """Thread-safe local storage backed by config.json and SQLite."""

    def __init__(self, data_dir: Path | None = None) -> None:
        self.data_dir = data_dir or get_data_dir()
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.config_path = self.data_dir / "config.json"
        self.db_path = self.data_dir / "projects.db"
        self._lock = threading.RLock()
        self._ensure_config()
        self._init_db()

    def _ensure_config(self) -> None:
        with self._lock:
            if not self.config_path.exists():
                self._write_config(dict(DEFAULT_CONFIG))
            else:
                try:
                    existing = json.loads(self.config_path.read_text(encoding="utf-8"))
                except (json.JSONDecodeError, OSError):
                    existing = {}
                merged = {**DEFAULT_CONFIG, **existing}
                merged["custom_categories"] = [c for c in merged.get("custom_categories", []) if c.strip().lower() != "university" and c.strip() != "دانشگاهی"]
                if "Other" not in merged["custom_categories"]:
                    merged["custom_categories"].append("Other")
                self._write_config(merged)

    def _write_config(self, cfg: dict[str, Any]) -> None:
        tmp_path = self.config_path.with_suffix(".tmp")
        tmp_path.write_text(json.dumps(cfg, indent=2, ensure_ascii=False), encoding="utf-8")
        tmp_path.replace(self.config_path)

    def get_config(self) -> dict[str, Any]:
        with self._lock:
            try:
                data = json.loads(self.config_path.read_text(encoding="utf-8"))
                return {**DEFAULT_CONFIG, **data}
            except (json.JSONDecodeError, OSError):
                return dict(DEFAULT_CONFIG)

    def update_config(self, patch: dict[str, Any]) -> dict[str, Any]:
        with self._lock:
            cfg = self.get_config()
            for key, value in patch.items():
                if key in DEFAULT_CONFIG and value is not None:
                    if key == "custom_categories":
                        value = [c for c in value if c.strip().lower() != "university" and c.strip() != "دانشگاهی"]
                    cfg[key] = value
            self._write_config(cfg)
            return cfg

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._lock, closing(self._connect()) as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS projects (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    clean_folder_name TEXT NOT NULL,
                    original_path TEXT NOT NULL UNIQUE,
                    copied_path TEXT DEFAULT '',
                    project_type TEXT NOT NULL,
                    tech_tags TEXT DEFAULT '[]',
                    category TEXT DEFAULT 'Personal',
                    status TEXT DEFAULT 'in_progress',
                    size_bytes INTEGER DEFAULT 0,
                    file_count INTEGER DEFAULT 0,
                    original_mtime REAL DEFAULT 0,
                    copied_mtime REAL DEFAULT 0,
                    sync_state TEXT DEFAULT 'not_copied',
                    sync_diff_count INTEGER DEFAULT 0,
                    last_checked_at TEXT DEFAULT '',
                    last_synced_at TEXT DEFAULT '',
                    last_backup_path TEXT DEFAULT '',
                    last_backup_at TEXT DEFAULT '',
                    notes TEXT DEFAULT '',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS backups (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL,
                    project_title TEXT NOT NULL,
                    zip_path TEXT NOT NULL,
                    zip_name TEXT NOT NULL,
                    size_bytes INTEGER DEFAULT 0,
                    excluded_heavy INTEGER DEFAULT 1,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
                )
                """
            )
            # Migrate metadata only; copied and original paths remain untouched.
            conn.execute("UPDATE projects SET category = 'Other' WHERE lower(trim(category)) = 'university' OR trim(category) = 'دانشگاهی'")
            conn.execute("UPDATE projects SET project_type = 'General / Other' WHERE lower(trim(project_type)) = 'university / academic'")
            conn.commit()

    def _row_to_project(self, row: sqlite3.Row) -> dict[str, Any]:
        item = dict(row)
        try:
            item["tech_tags"] = json.loads(item.get("tech_tags") or "[]")
        except json.JSONDecodeError:
            item["tech_tags"] = []
        return item

    def list_projects(self) -> list[dict[str, Any]]:
        with self._lock, closing(self._connect()) as conn:
            rows = conn.execute(
                "SELECT * FROM projects ORDER BY updated_at DESC, title COLLATE NOCASE ASC"
            ).fetchall()
            return [self._row_to_project(r) for r in rows]

    def get_project(self, project_id: str) -> dict[str, Any] | None:
        with self._lock, closing(self._connect()) as conn:
            row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
            return self._row_to_project(row) if row else None

    def get_project_by_original_path(self, original_path: str) -> dict[str, Any] | None:
        norm = str(Path(original_path))
        with self._lock, closing(self._connect()) as conn:
            row = conn.execute(
                "SELECT * FROM projects WHERE lower(original_path) = lower(?)", (norm,)
            ).fetchone()
            return self._row_to_project(row) if row else None

    def upsert_project(self, data: dict[str, Any]) -> dict[str, Any]:
        now = utc_now_iso()
        norm_orig = str(Path(data["original_path"]))
        with self._lock, closing(self._connect()) as conn:
            existing = self.get_project_by_original_path(norm_orig)
            tech_tags_json = json.dumps(data.get("tech_tags", []), ensure_ascii=False)
            if existing:
                pid = existing["id"]
                conn.execute(
                    """
                    UPDATE projects SET
                        title = ?,
                        clean_folder_name = ?,
                        project_type = ?,
                        tech_tags = ?,
                        size_bytes = ?,
                        file_count = ?,
                        original_mtime = ?,
                        updated_at = ?
                    WHERE id = ?
                    """,
                    (
                        data.get("title", existing["title"]),
                        data.get("clean_folder_name", existing["clean_folder_name"]),
                        data.get("project_type", existing["project_type"]),
                        tech_tags_json,
                        int(data.get("size_bytes", existing["size_bytes"])),
                        int(data.get("file_count", existing["file_count"])),
                        float(data.get("original_mtime", existing["original_mtime"])),
                        now,
                        pid,
                    ),
                )
            else:
                pid = str(uuid.uuid4())
                conn.execute(
                    """
                    INSERT INTO projects (
                        id, title, clean_folder_name, original_path, copied_path,
                        project_type, tech_tags, category, status, size_bytes,
                        file_count, original_mtime, copied_mtime, sync_state,
                        sync_diff_count, notes, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        pid,
                        data["title"],
                        data["clean_folder_name"],
                        norm_orig,
                        data.get("copied_path", ""),
                        data["project_type"],
                        tech_tags_json,
                        data.get("category", "Personal"),
                        data.get("status", "in_progress"),
                        int(data.get("size_bytes", 0)),
                        int(data.get("file_count", 0)),
                        float(data.get("original_mtime", 0)),
                        float(data.get("copied_mtime", 0)),
                        data.get("sync_state", "not_copied"),
                        int(data.get("sync_diff_count", 0)),
                        data.get("notes", ""),
                        now,
                        now,
                    ),
                )
            conn.commit()
            return self.get_project(pid)  # type: ignore[return-value]

    def update_project_fields(self, project_id: str, fields: dict[str, Any]) -> dict[str, Any] | None:
        allowed = {
            "title",
            "clean_folder_name",
            "copied_path",
            "project_type",
            "tech_tags",
            "category",
            "status",
            "size_bytes",
            "file_count",
            "original_mtime",
            "copied_mtime",
            "sync_state",
            "sync_diff_count",
            "last_checked_at",
            "last_synced_at",
            "last_backup_path",
            "last_backup_at",
            "notes",
        }
        updates: dict[str, Any] = {}
        for k, v in fields.items():
            if k in allowed:
                if k == "tech_tags" and isinstance(v, list):
                    updates[k] = json.dumps(v, ensure_ascii=False)
                else:
                    updates[k] = v
        if not updates:
            return self.get_project(project_id)

        updates["updated_at"] = utc_now_iso()
        assignments = ", ".join(f"{col} = ?" for col in updates.keys())
        values = list(updates.values()) + [project_id]

        with self._lock, closing(self._connect()) as conn:
            conn.execute(f"UPDATE projects SET {assignments} WHERE id = ?", values)
            conn.commit()
        return self.get_project(project_id)

    def delete_project(self, project_id: str) -> bool:
        with self._lock, closing(self._connect()) as conn:
            cur = conn.execute("DELETE FROM projects WHERE id = ?", (project_id,))
            conn.execute("DELETE FROM backups WHERE project_id = ?", (project_id,))
            conn.commit()
            return cur.rowcount > 0

    def record_backup(
        self,
        project_id: str,
        project_title: str,
        zip_path: str,
        zip_name: str,
        size_bytes: int,
        excluded_heavy: bool,
    ) -> dict[str, Any]:
        bid = str(uuid.uuid4())
        now = utc_now_iso()
        with self._lock, closing(self._connect()) as conn:
            conn.execute(
                """
                INSERT INTO backups (
                    id, project_id, project_title, zip_path, zip_name,
                    size_bytes, excluded_heavy, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    bid,
                    project_id,
                    project_title,
                    zip_path,
                    zip_name,
                    int(size_bytes),
                    1 if excluded_heavy else 0,
                    now,
                ),
            )
            conn.execute(
                """
                UPDATE projects
                SET last_backup_path = ?, last_backup_at = ?, updated_at = ?
                WHERE id = ?
                """,
                (zip_path, now, now, project_id),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM backups WHERE id = ?", (bid,)).fetchone()
            return dict(row)  # type: ignore[arg-type]

    def list_backups(self, project_id: str | None = None) -> list[dict[str, Any]]:
        with self._lock, closing(self._connect()) as conn:
            if project_id:
                rows = conn.execute(
                    "SELECT * FROM backups WHERE project_id = ? ORDER BY created_at DESC",
                    (project_id,),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT * FROM backups ORDER BY created_at DESC"
                ).fetchall()
            result = []
            for r in rows:
                item = dict(r)
                item["exists_on_disk"] = Path(item["zip_path"]).exists()
                item["excluded_heavy"] = bool(item["excluded_heavy"])
                result.append(item)
            return result

    def delete_backup_record(self, backup_id: str, delete_file: bool = False) -> bool:
        with self._lock, closing(self._connect()) as conn:
            row = conn.execute("SELECT * FROM backups WHERE id = ?", (backup_id,)).fetchone()
            if not row:
                return False
            if delete_file:
                p = Path(row["zip_path"])
                if p.exists() and p.is_file():
                    p.unlink()
            conn.execute("DELETE FROM backups WHERE id = ?", (backup_id,))
            conn.commit()
            return True
