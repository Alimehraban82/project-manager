"""FastAPI backend exposing all offline project management endpoints and serving built UI."""

from __future__ import annotations

import webbrowser
import threading
import uuid
from pathlib import Path
from typing import Any, Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from backend.config_store import LocalStore
from backend.paths import get_frontend_dist_dir, is_frozen
from backend.scanner import inspect_single_folder, list_system_drives, sanitize_folder_name, scan_directories
from backend.system_actions import (
    open_in_explorer,
    open_in_terminal,
    open_in_vscode,
    pick_folder_dialog,
)
from backend.workspace_ops import (
    check_project_changes,
    copy_project_to_destination,
    create_project_zip_backup,
    delete_workspace_copy,
    sync_project_updates,
)

# Set by main.py when PyWebView window is created
_WEBVIEW_WINDOW: Any = None


def set_webview_window(window: Any) -> None:
    global _WEBVIEW_WINDOW
    _WEBVIEW_WINDOW = window


class ConfigPatch(BaseModel):
    onboarding_completed: bool | None = None
    scan_formats: list[str] | None = None
    theme: Literal["dark", "light"] | None = None
    language: Literal["en", "fa"] | None = None
    destination_path: str | None = None
    backup_exclude_heavy: bool | None = None
    backup_use_subfolder: bool | None = None
    excluded_folders: list[str] | None = None
    scan_max_depth: int | None = Field(default=None, ge=1, le=10)
    custom_categories: list[str] | None = None
    default_view_mode: Literal["compact", "detailed"] | None = None


class PickFolderRequest(BaseModel):
    title: str = "Select Folder"
    initial_dir: str = ""
    save_as_destination: bool = False


class OpenActionRequest(BaseModel):
    path: str
    target: Literal["vscode", "explorer", "terminal"]


class ScanRequest(BaseModel):
    formats: list[str] | None = None
    roots: list[str]
    max_depth: int | None = Field(default=None, ge=1, le=10)


class ProjectCreateItem(BaseModel):
    title: str
    clean_folder_name: str | None = None
    original_path: str
    project_type: str = "General / Other"
    tech_tags: list[str] = Field(default_factory=list)
    category: str = "Personal"
    status: Literal["in_progress", "completed"] = "in_progress"
    size_bytes: int = 0
    file_count: int = 0
    original_mtime: float = 0.0
    notes: str = ""


class ProjectsImportRequest(BaseModel):
    projects: list[ProjectCreateItem]
    copy_to_destination: bool = False


class ImportSingleFolderRequest(BaseModel):
    folder_path: str
    copy_to_destination: bool = False


class ProjectPatch(BaseModel):
    title: str | None = None
    clean_folder_name: str | None = None
    category: str | None = None
    status: Literal["in_progress", "completed"] | None = None
    notes: str | None = None


class BulkCopyRequest(BaseModel):
    project_ids: list[str]


class BackupRequest(BaseModel):
    exclude_heavy: bool | None = None
    prefer_copied: bool = True


def create_app(store: LocalStore | None = None) -> FastAPI:
    local_store = store or LocalStore()
    app = FastAPI(title="DevVault — Project Manager", version="1.0.0")

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/api/health")
    def health() -> dict[str, Any]:
        return {
            "status": "ok",
            "offline": True,
            "frozen": is_frozen(),
            "data_dir": str(local_store.data_dir),
        }

    @app.get("/api/config")
    def get_config() -> dict[str, Any]:
        return local_store.get_config()

    @app.patch("/api/config")
    def patch_config(payload: ConfigPatch) -> dict[str, Any]:
        patch = payload.model_dump(exclude_none=True)
        if "destination_path" in patch and patch["destination_path"]:
            dest = Path(patch["destination_path"])
            dest.mkdir(parents=True, exist_ok=True)
            patch["destination_path"] = str(dest)
        return local_store.update_config(patch)

    @app.get("/api/system/drives")
    def get_drives() -> list[dict[str, Any]]:
        return list_system_drives()

    @app.post("/api/system/pick-folder")
    def pick_folder(payload: PickFolderRequest) -> dict[str, Any]:
        selected = pick_folder_dialog(
            webview_window=_WEBVIEW_WINDOW,
            title=payload.title,
            initial_dir=payload.initial_dir,
        )
        if not selected:
            return {"selected": None, "cancelled": True}

        if payload.save_as_destination:
            Path(selected).mkdir(parents=True, exist_ok=True)
            local_store.update_config({"destination_path": selected})

        return {"selected": selected, "cancelled": False}

    @app.post("/api/system/open")
    def system_open(payload: OpenActionRequest) -> dict[str, Any]:
        try:
            if payload.target == "explorer":
                open_in_explorer(payload.path)
            elif payload.target == "vscode":
                open_in_vscode(payload.path)
            elif payload.target == "terminal":
                open_in_terminal(payload.path)
            return {"ok": True}
        except FileNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except Exception as exc:
            raise HTTPException(status_code=500, detail=str(exc)) from exc

    @app.post("/api/scan")
    def run_scan(payload: ScanRequest) -> dict[str, Any]:
        cfg = local_store.get_config()
        depth = payload.max_depth or int(cfg.get("scan_max_depth", 4))
        dest_path = cfg.get("destination_path", "")
        local_store.update_config({"last_scan_paths": payload.roots})

        results = scan_directories(payload.roots, max_depth=depth, destination_path=dest_path, formats=payload.formats if payload.formats is not None else cfg.get("scan_formats"))
        for item in results:
            existing = local_store.get_project_by_original_path(item["original_path"])
            item["already_tracked"] = existing is not None
            item["existing_id"] = existing["id"] if existing else None

        return {"count": len(results), "candidates": results}

    @app.post("/api/system/contact-developer")
    def contact_developer() -> dict[str, bool]:
        if not webbrowser.open("https://web.telegram.org/k/#@alimehraban2237"):
            raise HTTPException(status_code=500, detail="Could not open the browser")
        return {"ok": True}

    @app.get("/api/projects")
    def list_projects() -> list[dict[str, Any]]:
        projects = local_store.list_projects()
        for p in projects:
            p["original_exists"] = Path(p["original_path"]).exists()
            p["copied_exists"] = bool(p.get("copied_path")) and Path(p["copied_path"]).exists()
        return projects

    @app.post("/api/projects")
    def import_projects(payload: ProjectsImportRequest) -> dict[str, Any]:
        cfg = local_store.get_config()
        dest_path = cfg.get("destination_path", "")
        imported: list[dict[str, Any]] = []
        errors: list[dict[str, str]] = []

        for item in payload.projects:
            data = item.model_dump()
            if not data.get("clean_folder_name"):
                data["clean_folder_name"] = sanitize_folder_name(data["title"])
            proj = local_store.upsert_project(data)
            if payload.copy_to_destination and dest_path:
                try:
                    copy_meta = copy_project_to_destination(proj, dest_path)
                    proj = local_store.update_project_fields(proj["id"], copy_meta) or proj
                except Exception as exc:
                    errors.append({"project": proj["title"], "error": str(exc)})
            proj["original_exists"] = Path(proj["original_path"]).exists()
            proj["copied_exists"] = bool(proj.get("copied_path")) and Path(proj["copied_path"]).exists()
            imported.append(proj)

        return {"imported": imported, "errors": errors}

    @app.post("/api/projects/import-folder")
    def import_single_folder(payload: ImportSingleFolderRequest) -> dict[str, Any]:
        try:
            meta = inspect_single_folder(payload.folder_path)
        except FileNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

        proj = local_store.upsert_project(meta)
        cfg = local_store.get_config()
        dest_path = cfg.get("destination_path", "")
        if payload.copy_to_destination and dest_path:
            copy_meta = copy_project_to_destination(proj, dest_path)
            proj = local_store.update_project_fields(proj["id"], copy_meta) or proj

        proj["original_exists"] = Path(proj["original_path"]).exists()
        proj["copied_exists"] = bool(proj.get("copied_path")) and Path(proj["copied_path"]).exists()
        return proj

    @app.patch("/api/projects/{project_id}")
    def patch_project(project_id: str, payload: ProjectPatch) -> dict[str, Any]:
        existing = local_store.get_project(project_id)
        if not existing:
            raise HTTPException(status_code=404, detail="Project not found")

        fields = payload.model_dump(exclude_none=True)
        if "title" in fields and "clean_folder_name" not in fields:
            fields["clean_folder_name"] = sanitize_folder_name(fields["title"])
        elif "clean_folder_name" in fields:
            fields["clean_folder_name"] = sanitize_folder_name(fields["clean_folder_name"])

        updated = local_store.update_project_fields(project_id, fields)
        if not updated:
            raise HTTPException(status_code=404, detail="Project not found")
        updated["original_exists"] = Path(updated["original_path"]).exists()
        updated["copied_exists"] = bool(updated.get("copied_path")) and Path(updated["copied_path"]).exists()
        return updated

    @app.delete("/api/projects/{project_id}")
    def delete_project(project_id: str, delete_copy: bool = Query(default=False)) -> dict[str, Any]:
        project = local_store.get_project(project_id)
        if not project:
            raise HTTPException(status_code=404, detail="Project not found")
        if delete_copy:
            with jobs_lock:
                if any(j["state"] in ("preparing", "running") for j in backup_jobs.values()):
                    raise HTTPException(status_code=409, detail="Wait for running backups to finish before deleting a workspace copy")
            try:
                delete_workspace_copy(project, local_store.get_config().get("destination_path", ""), local_store.list_projects())
            except (OSError, ValueError) as exc:
                raise HTTPException(status_code=400, detail=str(exc)) from exc
        ok = local_store.delete_project(project_id)
        if not ok:
            raise HTTPException(status_code=404, detail="Project not found")
        return {"deleted": True}

    @app.get("/api/projects/{project_id}/contents")
    def project_contents(project_id: str, relative: str = Query(default="")) -> dict[str, Any]:
        proj = local_store.get_project(project_id)
        if not proj:
            raise HTTPException(status_code=404, detail="Project not found")
        copied = proj.get("copied_path", "")
        root = Path(copied) if copied and Path(copied).is_dir() else Path(proj["original_path"])
        if not root.is_dir():
            raise HTTPException(status_code=404, detail="Project folder not found")
        root = root.resolve()
        selected = (root / relative).resolve()
        if not selected.is_relative_to(root) or not selected.is_dir():
            raise HTTPException(status_code=400, detail="Invalid project subfolder")
        try:
            entries = []
            for path in selected.iterdir():
                stat = path.stat(follow_symlinks=False)
                entries.append({"name": path.name, "is_directory": path.is_dir() and not path.is_symlink(), "is_link": path.is_symlink(), "size_bytes": stat.st_size if path.is_file() and not path.is_symlink() else None})
            entries.sort(key=lambda item: (not item["is_directory"], item["name"].casefold()))
        except OSError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        return {"name": selected.name, "path": str(selected), "relative": str(selected.relative_to(root)) if selected != root else "", "size_bytes": proj.get("size_bytes", 0), "entries": entries}

    @app.post("/api/projects/{project_id}/copy")
    def copy_project(project_id: str) -> dict[str, Any]:
        proj = local_store.get_project(project_id)
        if not proj:
            raise HTTPException(status_code=404, detail="Project not found")
        cfg = local_store.get_config()
        dest_path = cfg.get("destination_path", "")
        if not dest_path:
            raise HTTPException(status_code=400, detail="Destination workspace folder is not configured.")
        try:
            copy_meta = copy_project_to_destination(proj, dest_path)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

        updated = local_store.update_project_fields(project_id, copy_meta) or proj
        updated["original_exists"] = Path(updated["original_path"]).exists()
        updated["copied_exists"] = bool(updated.get("copied_path")) and Path(updated["copied_path"]).exists()
        return updated

    @app.post("/api/projects/copy-bulk")
    def copy_projects_bulk(payload: BulkCopyRequest) -> dict[str, Any]:
        cfg = local_store.get_config()
        dest_path = cfg.get("destination_path", "")
        if not dest_path:
            raise HTTPException(status_code=400, detail="Destination workspace folder is not configured.")

        copied: list[dict[str, Any]] = []
        errors: list[dict[str, str]] = []
        for pid in payload.project_ids:
            proj = local_store.get_project(pid)
            if not proj:
                continue
            try:
                copy_meta = copy_project_to_destination(proj, dest_path)
                updated = local_store.update_project_fields(pid, copy_meta) or proj
                updated["original_exists"] = Path(updated["original_path"]).exists()
                updated["copied_exists"] = bool(updated.get("copied_path")) and Path(updated["copied_path"]).exists()
                copied.append(updated)
            except Exception as exc:
                errors.append({"id": pid, "title": proj["title"], "error": str(exc)})
        return {"copied": copied, "errors": errors}

    @app.post("/api/projects/{project_id}/check-changes")
    def check_changes(project_id: str) -> dict[str, Any]:
        proj = local_store.get_project(project_id)
        if not proj:
            raise HTTPException(status_code=404, detail="Project not found")

        diff = check_project_changes(proj)
        updated = local_store.update_project_fields(
            project_id,
            {
                "sync_state": diff["sync_state"],
                "sync_diff_count": diff["sync_diff_count"],
                "last_checked_at": diff["last_checked_at"],
            },
        )
        return {"project": updated, "diff": diff}

    @app.post("/api/projects/{project_id}/sync")
    def sync_project(project_id: str) -> dict[str, Any]:
        proj = local_store.get_project(project_id)
        if not proj:
            raise HTTPException(status_code=404, detail="Project not found")
        try:
            sync_meta = sync_project_updates(proj)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

        synced_files = sync_meta.pop("synced_files", 0)
        updated = local_store.update_project_fields(project_id, sync_meta)
        if updated:
            updated["original_exists"] = Path(updated["original_path"]).exists()
            updated["copied_exists"] = bool(updated.get("copied_path")) and Path(updated["copied_path"]).exists()
        return {"project": updated, "synced_files": synced_files}

    def make_backup(project_id: str, payload: BackupRequest | None = None, progress: Any = None) -> dict[str, Any]:
        proj = local_store.get_project(project_id)
        if not proj:
            raise HTTPException(status_code=404, detail="Project not found")

        cfg = local_store.get_config()
        exclude_heavy = (
            payload.exclude_heavy
            if payload and payload.exclude_heavy is not None
            else bool(cfg.get("backup_exclude_heavy", True))
        )
        use_subfolder = bool(cfg.get("backup_use_subfolder", True))
        excluded_folders = cfg.get("excluded_folders")
        prefer_copied = payload.prefer_copied if payload else True

        try:
            res = create_project_zip_backup(
                proj,
                exclude_heavy=exclude_heavy,
                use_subfolder=use_subfolder,
                excluded_folders=excluded_folders,
                prefer_copied=prefer_copied,
                progress=progress,
            )
        except Exception as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

        record = local_store.record_backup(
            project_id=proj["id"],
            project_title=proj["title"],
            zip_path=res["zip_path"],
            zip_name=res["zip_name"],
            size_bytes=res["size_bytes"],
            excluded_heavy=exclude_heavy,
        )
        updated_proj = local_store.get_project(project_id)
        if updated_proj:
            updated_proj["original_exists"] = Path(updated_proj["original_path"]).exists()
            updated_proj["copied_exists"] = bool(updated_proj.get("copied_path")) and Path(
                updated_proj["copied_path"]
            ).exists()
        return {"backup": record, "details": res, "project": updated_proj}

    @app.post("/api/projects/{project_id}/backup")
    def backup_project(project_id: str, payload: BackupRequest | None = None) -> dict[str, Any]:
        return make_backup(project_id, payload)

    backup_jobs: dict[str, dict[str, Any]] = {}
    jobs_lock = threading.Lock()

    @app.post("/api/projects/{project_id}/backup-jobs")
    def start_backup_job(project_id: str, payload: BackupRequest | None = None) -> dict[str, str]:
        if not local_store.get_project(project_id):
            raise HTTPException(status_code=404, detail="Project not found")
        with jobs_lock:
            if any(j["project_id"] == project_id and j["state"] in ("preparing", "running") for j in backup_jobs.values()):
                raise HTTPException(status_code=409, detail="A backup is already running for this project")
            job_id = uuid.uuid4().hex
            backup_jobs[job_id] = {"project_id": project_id, "state": "preparing", "processed": 0, "total": 0}
        def report(processed: int, total: int, state: str) -> None:
            with jobs_lock:
                backup_jobs[job_id].update(processed=processed, total=total, state=state)
        def worker() -> None:
            try:
                result = make_backup(project_id, payload, report)
                with jobs_lock:
                    backup_jobs[job_id].update(state="completed", result=result)
            except Exception as exc:
                detail = exc.detail if isinstance(exc, HTTPException) else str(exc)
                with jobs_lock:
                    backup_jobs[job_id].update(state="error", error=str(detail))
        threading.Thread(target=worker, daemon=True).start()
        return {"job_id": job_id}

    @app.get("/api/backup-jobs/{job_id}")
    def get_backup_job(job_id: str) -> dict[str, Any]:
        with jobs_lock:
            if job_id not in backup_jobs:
                raise HTTPException(status_code=404, detail="Backup job not found")
            return dict(backup_jobs[job_id])

    @app.get("/api/backups")
    def list_backups(project_id: str | None = Query(default=None)) -> list[dict[str, Any]]:
        return local_store.list_backups(project_id=project_id)

    @app.delete("/api/backups/{backup_id}")
    def delete_backup(backup_id: str, delete_file: bool = Query(default=False)) -> dict[str, Any]:
        ok = local_store.delete_backup_record(backup_id, delete_file=delete_file)
        if not ok:
            raise HTTPException(status_code=404, detail="Backup record not found")
        return {"deleted": True}

    # Serve production frontend bundle when available
    dist_dir = get_frontend_dist_dir()
    if dist_dir.exists() and (dist_dir / "index.html").exists():
        assets_dir = dist_dir / "assets"
        if assets_dir.exists():
            app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

        @app.get("/{full_path:path}")
        def serve_spa(full_path: str) -> FileResponse:
            if full_path.startswith("api/"):
                raise HTTPException(status_code=404, detail="Not found")
            candidate = dist_dir / full_path
            if full_path and candidate.exists() and candidate.is_file():
                return FileResponse(candidate)
            return FileResponse(dist_dir / "index.html")

    return app
