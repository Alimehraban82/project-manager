"""Non-destructive copy, smart sync/change detection, and in-folder ZIP backup operations."""

from __future__ import annotations

import hashlib
import os
import shutil
import zipfile
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any, Callable

from backend.config_store import DEFAULT_EXCLUDED_FOLDERS, utc_now_iso
from backend.scanner import compute_folder_stats, sanitize_folder_name

SYNC_SKIP_DIRS = {
    "backups",
    "__pycache__",
    ".git",
    ".pytest_cache",
    ".mypy_cache",
    "node_modules",
    ".venv",
    "venv",
}


def _file_sha256(path: Path, chunk_size: int = 1024 * 256) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        while chunk := f.read(chunk_size):
            h.update(chunk)
    return h.hexdigest()


def _snapshot_tree(root: Path) -> dict[str, tuple[int, float, Path]]:
    """Build relative_path -> (size, mtime, full_path) map ignoring regenerable & backup dirs."""
    snap: dict[str, tuple[int, float, Path]] = {}
    if not root.exists() or not root.is_dir():
        return snap

    for dirpath, dirnames, filenames in os.walk(root, topdown=True, followlinks=False):
        dirnames[:] = [d for d in dirnames if d.lower() not in SYNC_SKIP_DIRS]
        for fname in filenames:
            if "_Backup_" in fname and fname.lower().endswith(".zip"):
                continue
            fpath = Path(dirpath) / fname
            try:
                st = fpath.stat()
            except OSError:
                continue
            rel = str(fpath.relative_to(root)).replace("\\", "/")
            snap[rel] = (st.st_size, st.st_mtime, fpath)
    return snap


def resolve_destination_folder(
    destination_root: Path,
    category: str,
    clean_folder_name: str,
    existing_copied_path: str = "",
) -> Path:
    """Resolve a clean, collision-safe destination directory for a project copy."""
    cat_folder = sanitize_folder_name(category or "Personal")
    proj_folder = sanitize_folder_name(clean_folder_name or "Untitled_Project")
    cat_dir = destination_root / cat_folder
    cat_dir.mkdir(parents=True, exist_ok=True)

    candidate = cat_dir / proj_folder
    if existing_copied_path:
        existing = Path(existing_copied_path)
        if existing.exists() and existing.parent == cat_dir and existing.name == proj_folder:
            return existing

    if not candidate.exists():
        return candidate

    # If candidate already exists and is a different project, disambiguate cleanly
    idx = 2
    while True:
        alt = cat_dir / f"{proj_folder}_{idx}"
        if not alt.exists():
            return alt
        idx += 1


def copy_project_to_destination(
    project: dict[str, Any],
    destination_root_str: str,
) -> dict[str, Any]:
    """Copy original project non-destructively into destination/<Category>/<CleanTitle>."""
    if not destination_root_str:
        raise ValueError("Destination workspace path is not configured.")

    orig = Path(project["original_path"])
    if not orig.exists() or not orig.is_dir():
        raise FileNotFoundError(f"Original project path does not exist: {orig}")

    dest_root = Path(destination_root_str)
    dest_root.mkdir(parents=True, exist_ok=True)

    # Prevent copying into self or subfolder of original
    if dest_root.resolve() == orig.resolve() or orig.resolve() in dest_root.resolve().parents:
        raise ValueError("Destination folder cannot be inside the original project folder.")

    target_dir = resolve_destination_folder(
        dest_root,
        project.get("category", "Personal"),
        project.get("clean_folder_name") or sanitize_folder_name(project["title"]),
        project.get("copied_path", ""),
    )

    shutil.copytree(orig, target_dir, dirs_exist_ok=True, copy_function=shutil.copy2)

    orig_stats = compute_folder_stats(orig)
    copied_stats = compute_folder_stats(target_dir)
    now = utc_now_iso()

    return {
        "copied_path": str(target_dir),
        "size_bytes": orig_stats["size_bytes"],
        "file_count": orig_stats["file_count"],
        "original_mtime": orig_stats["original_mtime"],
        "copied_mtime": copied_stats["original_mtime"],
        "sync_state": "up_to_date",
        "sync_diff_count": 0,
        "last_checked_at": now,
        "last_synced_at": now,
    }


def check_project_changes(project: dict[str, Any]) -> dict[str, Any]:
    """Compare Original Path vs Copied Path using timestamps, sizes, and SHA-256 hashes."""
    orig = Path(project["original_path"])
    copied_str = project.get("copied_path", "")
    now = utc_now_iso()

    if not orig.exists() or not orig.is_dir():
        return {
            "sync_state": "original_missing",
            "sync_diff_count": 0,
            "added": [],
            "modified": [],
            "removed": [],
            "last_checked_at": now,
        }

    if not copied_str:
        return {
            "sync_state": "not_copied",
            "sync_diff_count": 0,
            "added": [],
            "modified": [],
            "removed": [],
            "last_checked_at": now,
        }

    copied = Path(copied_str)
    if not copied.exists() or not copied.is_dir():
        return {
            "sync_state": "copied_missing",
            "sync_diff_count": 0,
            "added": [],
            "modified": [],
            "removed": [],
            "last_checked_at": now,
        }

    orig_snap = _snapshot_tree(orig)
    copy_snap = _snapshot_tree(copied)

    added: list[str] = []
    modified: list[str] = []
    removed: list[str] = []

    for rel, (o_size, o_mtime, o_path) in orig_snap.items():
        if rel not in copy_snap:
            added.append(rel)
            continue
        c_size, c_mtime, c_path = copy_snap[rel]
        if o_size != c_size:
            modified.append(rel)
        elif abs(o_mtime - c_mtime) > 2.0:
            # Verify with SHA-256 so untouched files with shifted mtimes don't false-trigger
            try:
                if _file_sha256(o_path) != _file_sha256(c_path):
                    modified.append(rel)
            except OSError:
                modified.append(rel)

    for rel in copy_snap:
        if rel not in orig_snap:
            removed.append(rel)

    diff_count = len(added) + len(modified)
    sync_state = "changes_detected" if diff_count > 0 else "up_to_date"

    return {
        "sync_state": sync_state,
        "sync_diff_count": diff_count,
        "added": added[:50],
        "modified": modified[:50],
        "removed": removed[:50],
        "added_count": len(added),
        "modified_count": len(modified),
        "removed_count": len(removed),
        "last_checked_at": now,
    }


def sync_project_updates(project: dict[str, Any]) -> dict[str, Any]:
    """Sync newer/changed files from Original Path to Copied Path safely."""
    orig = Path(project["original_path"])
    copied_str = project.get("copied_path", "")
    if not orig.exists():
        raise FileNotFoundError(f"Original path not found: {orig}")
    if not copied_str:
        raise ValueError("Project has not been copied to a destination folder yet.")

    copied = Path(copied_str)
    copied.mkdir(parents=True, exist_ok=True)

    diff = check_project_changes(project)
    files_to_copy = set(diff.get("added", [])) | set(diff.get("modified", []))

    # Ensure full diff if more than 50 files changed
    orig_snap = _snapshot_tree(orig)
    copy_snap = _snapshot_tree(copied)
    for rel, (o_size, o_mtime, o_path) in orig_snap.items():
        if rel not in copy_snap:
            files_to_copy.add(rel)
        else:
            c_size, c_mtime, c_path = copy_snap[rel]
            if o_size != c_size or abs(o_mtime - c_mtime) > 2.0:
                if rel in files_to_copy or o_size != c_size or _file_sha256(o_path) != _file_sha256(c_path):
                    files_to_copy.add(rel)

    synced_files = 0
    for rel in files_to_copy:
        src = orig / rel
        dst = copied / rel
        if src.exists() and src.is_file():
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dst)
            synced_files += 1

    orig_stats = compute_folder_stats(orig)
    copied_stats = compute_folder_stats(copied)
    now = utc_now_iso()

    return {
        "synced_files": synced_files,
        "size_bytes": orig_stats["size_bytes"],
        "file_count": orig_stats["file_count"],
        "original_mtime": orig_stats["original_mtime"],
        "copied_mtime": copied_stats["original_mtime"],
        "sync_state": "up_to_date",
        "sync_diff_count": 0,
        "last_checked_at": now,
        "last_synced_at": now,
    }


def create_project_zip_backup(
    project: dict[str, Any],
    exclude_heavy: bool = True,
    use_subfolder: bool = True,
    excluded_folders: list[str] | None = None,
    prefer_copied: bool = True,
    progress: Callable[[int, int, str], None] | None = None,
) -> dict[str, Any]:
    """Create a timestamped ZIP backup directly inside the project's folder (or Backups/ subfolder)."""
    copied_str = project.get("copied_path", "")
    orig_str = project["original_path"]

    if prefer_copied and copied_str and Path(copied_str).exists():
        target_root = Path(copied_str)
    elif Path(orig_str).exists():
        target_root = Path(orig_str)
    else:
        raise FileNotFoundError("Neither original path nor copied path exists on disk.")

    clean_title = project.get("clean_folder_name") or sanitize_folder_name(project["title"])
    today = datetime.now().strftime("%Y-%m-%d")
    backup_dir = (target_root / "Backups") if use_subfolder else target_root
    backup_dir.mkdir(parents=True, exist_ok=True)

    stamp = datetime.now().strftime("%Y-%m-%d_%H%M%S")
    zip_name = f"{clean_title}_Backup_{stamp}_{uuid.uuid4().hex[:8]}.zip"
    zip_path = backup_dir / zip_name
    excluded_set = {d.lower() for d in (excluded_folders if excluded_folders is not None else DEFAULT_EXCLUDED_FOLDERS)}
    tmp_zip = backup_dir / f".{zip_name}.{uuid.uuid4().hex}.tmp"
    archived_files = 0
    if progress:
        progress(0, 0, "preparing")
    files: list[tuple[Path, int]] = []
    def walk_error(exc: OSError) -> None:
        raise exc
    for dirpath, dirnames, filenames in os.walk(target_root, topdown=True, followlinks=False, onerror=walk_error):
        dirnames[:] = [d for d in dirnames if d.lower() != "backups" and not (exclude_heavy and d.lower() in excluded_set)]
        for directory in dirnames:
            if (Path(dirpath) / directory).is_symlink():
                raise ValueError(f"Cannot back up symbolic link safely: {Path(dirpath) / directory}")
        for fname in filenames:
            if fname.lower().endswith(".tmp") or ("_backup_" in fname.lower() and fname.lower().endswith(".zip")):
                continue
            fpath = Path(dirpath) / fname
            if fpath.is_symlink():
                raise ValueError(f"Cannot back up symbolic link safely: {fpath}")
            files.append((fpath, fpath.stat().st_size))
    total = sum(size for _, size in files)
    done = 0
    stored_extensions = {".zip", ".7z", ".rar", ".gz", ".bz2", ".xz", ".jpg", ".jpeg", ".png", ".webp", ".mp3", ".mp4", ".mov", ".mkv", ".ogg", ".pdf"}
    try:
        if progress:
            progress(done, total, "running")
        with zipfile.ZipFile(tmp_zip, mode="w", compression=zipfile.ZIP_DEFLATED, compresslevel=1, allowZip64=True) as zf:
            for fpath, expected_size in files:
                info = zipfile.ZipInfo.from_file(fpath, arcname=str(fpath.relative_to(target_root)))
                info.compress_type = zipfile.ZIP_STORED if fpath.suffix.lower() in stored_extensions else zipfile.ZIP_DEFLATED
                info._compresslevel = 1
                copied = 0
                with fpath.open("rb") as source, zf.open(info, "w", force_zip64=True) as target:
                    while chunk := source.read(1024 * 1024):
                        target.write(chunk)
                        copied += len(chunk)
                        done += len(chunk)
                        if progress:
                            progress(done, total, "running")
                if copied != expected_size:
                    raise OSError(f"File size changed during backup: {fpath}")
                archived_files += 1
        tmp_zip.replace(zip_path)
    except Exception:
        tmp_zip.unlink(missing_ok=True)
        raise

    return {
        "zip_path": str(zip_path),
        "zip_name": zip_name,
        "backup_dir": str(backup_dir),
        "size_bytes": zip_path.stat().st_size,
        "archived_files": archived_files,
        "excluded_heavy": exclude_heavy,
    }


def delete_workspace_copy(project: dict[str, Any], workspace_path: str, projects: list[dict[str, Any]]) -> None:
    """Delete only a verified workspace copy; never delete/overlap a tracked source or another copy.

    Refuse links and Windows reparse points rather than attempting to follow them.
    Metadata is intentionally not removed here if deletion fails.
    """
    copied = project.get("copied_path", "")
    if not copied or not workspace_path:
        raise ValueError("No copied folder or workspace is configured.")
    raw_copy = Path(copied)
    raw_workspace = Path(workspace_path)
    if not raw_copy.is_absolute() or not raw_workspace.is_absolute():
        raise ValueError("Workspace and copied folder paths must be absolute.")

    def is_link_or_reparse(path: Path) -> bool:
        st = path.lstat()
        return path.is_symlink() or bool(getattr(st, "st_file_attributes", 0) & 0x400)

    if not raw_workspace.is_dir() or not raw_copy.is_dir():
        raise ValueError("Workspace or copied folder does not exist.")
    workspace = raw_workspace.resolve(strict=True)
    target = raw_copy.resolve(strict=True)
    if target == workspace or not target.is_relative_to(workspace):
        raise ValueError("The copied folder must be strictly inside the current workspace.")
    # Refuse aliases in the workspace path and between workspace and target.
    for path in [raw_workspace, raw_copy, *raw_copy.parents]:
        if path.exists() and is_link_or_reparse(path):
            raise ValueError(f"Refusing a linked path: {path}")
    for other in projects:
        paths = [other.get("original_path", "")]
        if other.get("id") != project.get("id"):
            paths.append(other.get("copied_path", ""))
        for text in paths:
            if not text:
                continue
            protected = Path(text).resolve()
            if target == protected or target.is_relative_to(protected) or protected.is_relative_to(target):
                raise ValueError("The copy overlaps a tracked original or another project copy.")

    def walk_error(exc: OSError) -> None:
        raise exc
    for root, dirs, files in os.walk(target, followlinks=False, onerror=walk_error):
        for name in dirs + files:
            child = Path(root) / name
            if is_link_or_reparse(child):
                raise ValueError(f"Refusing to delete a folder containing a link: {child}")
    shutil.rmtree(target)
