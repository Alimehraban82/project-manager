"""Offline filesystem scanner and local project detection heuristics."""

from __future__ import annotations

import json
import os
import re
from pathlib import Path
from typing import Any

import psutil

SKIP_DIR_NAMES = {
    "$recycle.bin",
    "system volume information",
    "windows",
    "program files",
    "program files (x86)",
    "programdata",
    "recovery",
    "appdata",
    "node_modules",
    ".venv",
    "venv",
    "env",
    "__pycache__",
    ".git",
    ".svn",
    ".hg",
    ".idea",
    ".vscode",
    "site-packages",
    "dist",
    "build",
    ".next",
    ".nuxt",
    ".cache",
    "target",
    "bin",
    "obj",
    "backups",
}

UNIVERSITY_KEYWORDS = (
    "university",
    "uni",
    "course",
    "homework",
    "assignment",
    "thesis",
    "semester",
    "lecture",
    "syllabus",
    "exam",
    "midterm",
    "final_project",
    "term",
    "دانشگاه",
    "درس",
    "جزوه",
    "تمرین",
    "پایان",
    "تحقیق",
    "امتحان",
)

COMPLETED_NAME_MARKERS = (
    "final",
    "finished",
    "done",
    "release",
    "ready",
    "complete",
    "completed",
    "v1.0",
    "تمام",
    "آماده",
    "نهایی",
)


def list_system_drives() -> list[dict[str, Any]]:
    """Return available local drives with capacity info (100% offline)."""
    drives: list[dict[str, Any]] = []
    seen: set[str] = set()
    for part in psutil.disk_partitions(all=False):
        mount = part.mountpoint
        if mount in seen:
            continue
        seen.add(mount)
        try:
            usage = psutil.disk_usage(mount)
            drives.append(
                {
                    "path": mount,
                    "label": mount.rstrip("\\/"),
                    "fstype": part.fstype or "NTFS",
                    "total_bytes": usage.total,
                    "free_bytes": usage.free,
                    "used_bytes": usage.used,
                }
            )
        except OSError:
            continue
    return drives


def sanitize_folder_name(name: str) -> str:
    """Produce a clean Windows-safe folder name from a project title."""
    cleaned = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "", name).strip()
    cleaned = re.sub(r"[\s\-]+", "_", cleaned)
    cleaned = re.sub(r"_+", "_", cleaned).strip("._ ")
    return cleaned or "Untitled_Project"


def make_display_title(folder_name: str) -> str:
    """Create a human-readable title from a raw directory name."""
    title = folder_name.replace("_", " ").replace("-", " ")
    title = re.sub(r"\s+", " ", title).strip()
    return title or folder_name


def compute_folder_stats(root: Path, exclude_heavy_for_mtime: bool = True) -> dict[str, Any]:
    """Compute total size, file count, and latest modification timestamp safely."""
    total_bytes = 0
    file_count = 0
    latest_mtime = 0.0

    heavy_dirs = {"node_modules", ".venv", "venv", "__pycache__", ".git", ".next", "target"}

    for dirpath, dirnames, filenames in os.walk(root, topdown=True, followlinks=False):
        # Skip nested Backups folder for mtime checks, still count normal files safely
        pruned: list[str] = []
        for d in dirnames:
            dl = d.lower()
            if dl in {".git", "__pycache__"}:
                continue
            pruned.append(d)
        dirnames[:] = pruned

        rel_parts = {p.lower() for p in Path(dirpath).relative_to(root).parts}
        in_heavy = bool(rel_parts & heavy_dirs)

        for fname in filenames:
            fpath = Path(dirpath) / fname
            try:
                st = fpath.stat()
            except OSError:
                continue
            total_bytes += st.st_size
            file_count += 1
            if not (exclude_heavy_for_mtime and in_heavy):
                if st.st_mtime > latest_mtime:
                    latest_mtime = st.st_mtime

    if latest_mtime == 0.0:
        try:
            latest_mtime = root.stat().st_mtime
        except OSError:
            latest_mtime = 0.0

    return {
        "size_bytes": total_bytes,
        "file_count": file_count,
        "original_mtime": latest_mtime,
    }


def detect_project_metadata(folder: Path) -> dict[str, Any] | None:
    """Analyze a single folder using local filesystem heuristics.

    Returns metadata dict if the folder looks like a project, else None.
    """
    try:
        entries = list(folder.iterdir())
    except OSError:
        return None

    files_lower = {e.name.lower(): e for e in entries if e.is_file()}
    dirs_lower = {e.name.lower(): e for e in entries if e.is_dir()}
    extensions = {e.suffix.lower() for e in entries if e.is_file() and e.suffix}

    path_lower = str(folder).lower()
    name_lower = folder.name.lower()

    tech_tags: list[str] = []
    project_type = ""
    is_project = False

    # 1. Web / JS / TS / Electron
    if "package.json" in files_lower:
        is_project = True
        pkg_data: dict[str, Any] = {}
        try:
            pkg_data = json.loads(files_lower["package.json"].read_text(encoding="utf-8", errors="ignore"))
        except (json.JSONDecodeError, OSError):
            pkg_data = {}
        deps = {
            **pkg_data.get("dependencies", {}),
            **pkg_data.get("devDependencies", {}),
        }
        dep_keys = {k.lower() for k in deps.keys()}

        if "electron" in dep_keys:
            project_type = "Electron"
            tech_tags.append("Electron")
        elif "next" in dep_keys:
            project_type = "Web / Next.js"
            tech_tags.extend(["Next.js", "React"])
        elif "react" in dep_keys:
            project_type = "Web / React"
            tech_tags.append("React")
        elif "vue" in dep_keys:
            project_type = "Web / Vue"
            tech_tags.append("Vue")
        elif "svelte" in dep_keys:
            project_type = "Web / Svelte"
            tech_tags.append("Svelte")
        else:
            project_type = "Web / Node.js"
            tech_tags.append("Node.js")

        if "vite" in dep_keys:
            tech_tags.append("Vite")
        if "typescript" in dep_keys or "tsconfig.json" in files_lower:
            tech_tags.append("TypeScript")
        if "tailwindcss" in dep_keys:
            tech_tags.append("Tailwind")

    # 2. Python
    elif (
        "requirements.txt" in files_lower
        or "pyproject.toml" in files_lower
        or "setup.py" in files_lower
        or "pipfile" in files_lower
        or ".py" in extensions
    ):
        is_project = True
        project_type = "Python"
        tech_tags.append("Python")
        req_text = ""
        for req_name in ("requirements.txt", "pyproject.toml"):
            if req_name in files_lower:
                try:
                    req_text += files_lower[req_name].read_text(encoding="utf-8", errors="ignore").lower()
                except OSError:
                    pass
        if "fastapi" in req_text:
            tech_tags.append("FastAPI")
        if "pywebview" in req_text:
            tech_tags.append("PyWebView")
        if "django" in req_text:
            tech_tags.append("Django")
        if "flask" in req_text:
            tech_tags.append("Flask")
        if "torch" in req_text or "tensorflow" in req_text:
            tech_tags.append("ML/AI")

    # 3. Blender 3D
    elif ".blend" in extensions or ".blend1" in extensions:
        is_project = True
        project_type = "Blender 3D"
        tech_tags.append("Blender")

    # 4. Rust / Go / .NET / Java / C++
    elif "cargo.toml" in files_lower:
        is_project = True
        project_type = "Rust"
        tech_tags.append("Rust")
    elif "go.mod" in files_lower:
        is_project = True
        project_type = "Go"
        tech_tags.append("Go")
    elif ".csproj" in extensions or ".sln" in extensions:
        is_project = True
        project_type = ".NET / C#"
        tech_tags.append("C#")
    elif "pom.xml" in files_lower or "build.gradle" in files_lower or "build.gradle.kts" in files_lower:
        is_project = True
        project_type = "Java"
        tech_tags.append("Java")
    elif "cmakelists.txt" in files_lower or ".cpp" in extensions:
        is_project = True
        project_type = "C / C++"
        tech_tags.append("C++")

    # 5. Game Dev (Unity / Unreal / Godot)
    elif ".uproject" in extensions or ("assets" in dirs_lower and "projectsettings" in dirs_lower) or "project.godot" in files_lower:
        is_project = True
        project_type = "Game Dev"
        if ".uproject" in extensions:
            tech_tags.append("Unreal")
        elif "project.godot" in files_lower:
            tech_tags.append("Godot")
        else:
            tech_tags.append("Unity")

    # 6. Design / Media
    elif extensions & {".psd", ".ai", ".fig", ".aep", ".prproj"}:
        is_project = True
        project_type = "Design / Media"
        tech_tags.append("Creative")

    # 7. Static Web
    elif "index.html" in files_lower and (".css" in extensions or ".js" in extensions or "css" in dirs_lower):
        is_project = True
        project_type = "Web / Static"
        tech_tags.extend(["HTML", "CSS"])

    # 8. University / Academic
    has_uni_keyword = any(kw in path_lower for kw in UNIVERSITY_KEYWORDS)
    has_academic_docs = bool(extensions & {".pdf", ".pptx", ".docx", ".tex"})
    if not is_project and (has_academic_docs and (has_uni_keyword or len(entries) >= 2)):
        is_project = True
        project_type = "University / Academic"
        if ".pdf" in extensions:
            tech_tags.append("PDF")
        if ".pptx" in extensions:
            tech_tags.append("Slides")
        if ".tex" in extensions:
            tech_tags.append("LaTeX")
        if ".docx" in extensions:
            tech_tags.append("Docs")

    if not is_project:
        return None

    # Category suggestion
    if has_uni_keyword or project_type == "University / Academic":
        suggested_category = "University"
    elif project_type in {"Blender 3D", "Design / Media"} and "client" not in path_lower:
        suggested_category = "Personal"
    else:
        suggested_category = "Personal"

    # Status suggestion
    has_build_artifact = bool(dirs_lower.keys() & {"dist", "build", "release", "out"})
    has_completed_marker = any(m in name_lower for m in COMPLETED_NAME_MARKERS)
    if has_completed_marker or (project_type == "University / Academic" and ".pdf" in extensions and ".pptx" in extensions):
        suggested_status = "completed"
    elif has_build_artifact and "readme.md" in files_lower:
        suggested_status = "completed"
    else:
        suggested_status = "in_progress"

    # Deduplicate tags preserving order
    unique_tags = list(dict.fromkeys(tech_tags))

    return {
        "title": make_display_title(folder.name),
        "clean_folder_name": sanitize_folder_name(folder.name),
        "original_path": str(folder),
        "project_type": project_type,
        "tech_tags": unique_tags,
        "category": suggested_category,
        "status": suggested_status,
    }


def inspect_single_folder(folder_path: str) -> dict[str, Any]:
    """Inspect a user-selected folder as a project (using fallback type if generic)."""
    folder = Path(folder_path).resolve()
    if not folder.exists() or not folder.is_dir():
        raise FileNotFoundError(f"Directory not found: {folder_path}")

    meta = detect_project_metadata(folder)
    if meta is None:
        meta = {
            "title": make_display_title(folder.name),
            "clean_folder_name": sanitize_folder_name(folder.name),
            "original_path": str(folder),
            "project_type": "General / Other",
            "tech_tags": ["Local"],
            "category": "Other",
            "status": "in_progress",
        }
    stats = compute_folder_stats(folder)
    return {**meta, **stats}


def scan_directories(
    roots: list[str],
    max_depth: int = 4,
    destination_path: str = "",
) -> list[dict[str, Any]]:
    """Walk selected drives/directories and detect local projects without descending into detected roots."""
    detected: list[dict[str, Any]] = []
    seen_paths: set[str] = set()

    dest_resolved = Path(destination_path).resolve() if destination_path else None

    for root_str in roots:
        root = Path(root_str).resolve()
        if not root.exists() or not root.is_dir():
            continue

        # Breadth/depth-bounded walk
        stack: list[tuple[Path, int]] = [(root, 0)]
        while stack:
            current, depth = stack.pop(0)
            curr_key = str(current).lower()
            if curr_key in seen_paths:
                continue

            # Never scan inside the destination workspace itself
            if dest_resolved and (current == dest_resolved or dest_resolved in current.parents):
                continue

            # Skip system / ignored directories
            if current.name.lower() in SKIP_DIR_NAMES or (current.name.startswith(".") and depth > 0):
                continue

            # Check if current folder itself is a project (skip drive root itself like C:\)
            if depth > 0 or len(current.parts) > 1:
                meta = detect_project_metadata(current)
                if meta is not None:
                    seen_paths.add(curr_key)
                    stats = compute_folder_stats(current)
                    detected.append({**meta, **stats})
                    # Do not descend inside a detected project root
                    continue

            if depth >= max_depth:
                continue

            try:
                subdirs = [
                    d
                    for d in current.iterdir()
                    if d.is_dir()
                    and not d.is_symlink()
                    and d.name.lower() not in SKIP_DIR_NAMES
                    and not d.name.startswith(".")
                ]
            except OSError:
                continue

            for sd in subdirs:
                stack.append((sd, depth + 1))

    detected.sort(key=lambda item: item["title"].lower())
    return detected
