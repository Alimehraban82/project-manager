"""Automated verification suite for scanner, safe copy, smart sync, and ZIP backups."""

from __future__ import annotations

import tempfile
import time
import unittest
import zipfile
from pathlib import Path

from fastapi.testclient import TestClient

from backend.api import create_app
from backend.config_store import LocalStore
from backend.scanner import detect_project_metadata, scan_directories
from backend.workspace_ops import (
    check_project_changes,
    copy_project_to_destination,
    create_project_zip_backup,
    sync_project_updates,
)


class ProjectManagerCoreTests(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)
        self.data_dir = self.root / "appdata"
        self.source_area = self.root / "source_area"
        self.dest_area = self.root / "dest_hub"
        self.source_area.mkdir()
        self.dest_area.mkdir()

        # 1. Create a React web project
        self.react_dir = self.source_area / "Cafe B2B"
        self.react_dir.mkdir()
        (self.react_dir / "package.json").write_text(
            '{"name": "cafe-b2b", "dependencies": {"react": "^18.0.0", "vite": "^6.0.0"}}',
            encoding="utf-8",
        )
        (self.react_dir / "src").mkdir()
        (self.react_dir / "src" / "App.tsx").write_text("export const App = () => null;", encoding="utf-8")
        (self.react_dir / "node_modules").mkdir()
        (self.react_dir / "node_modules" / "heavy.js").write_text("x" * 1000, encoding="utf-8")

        # 2. Create a Python project
        self.py_dir = self.source_area / "data-pipeline"
        self.py_dir.mkdir()
        (self.py_dir / "requirements.txt").write_text("fastapi==0.115.0\n", encoding="utf-8")
        (self.py_dir / "main.py").write_text("print('hello')\n", encoding="utf-8")

        # 3. Create a Blender project
        self.blend_dir = self.source_area / "SciFi_Scene"
        self.blend_dir.mkdir()
        (self.blend_dir / "scene.blend").write_bytes(b"BLENDER-v300")

        # 4. Create a University project
        self.uni_dir = self.source_area / "University_Algorithms_Course"
        self.uni_dir.mkdir()
        (self.uni_dir / "lecture_notes.pdf").write_bytes(b"%PDF-1.4")
        (self.uni_dir / "slides.pptx").write_bytes(b"PK\x03\x04")

        self.store = LocalStore(data_dir=self.data_dir)
        self.client = TestClient(create_app(self.store))

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def test_project_detection_heuristics(self) -> None:
        react_meta = detect_project_metadata(self.react_dir)
        assert react_meta is not None
        self.assertEqual(react_meta["project_type"], "Web / React")
        self.assertEqual(react_meta["clean_folder_name"], "Cafe_B2B")

        py_meta = detect_project_metadata(self.py_dir)
        assert py_meta is not None
        self.assertEqual(py_meta["project_type"], "Python")
        self.assertIn("FastAPI", py_meta["tech_tags"])

        blend_meta = detect_project_metadata(self.blend_dir)
        assert blend_meta is not None
        self.assertEqual(blend_meta["project_type"], "Blender 3D")

        uni_meta = detect_project_metadata(self.uni_dir)
        assert uni_meta is not None
        self.assertEqual(uni_meta["project_type"], "University / Academic")
        self.assertEqual(uni_meta["category"], "University")
        self.assertEqual(uni_meta["status"], "completed")

    def test_scan_copy_sync_and_zip_backup(self) -> None:
        candidates = scan_directories([str(self.source_area)], max_depth=3, destination_path=str(self.dest_area))
        self.assertEqual(len(candidates), 4)

        # Upsert React project
        react_cand = next(c for c in candidates if c["clean_folder_name"] == "Cafe_B2B")
        proj = self.store.upsert_project(react_cand)
        self.assertEqual(proj["status"], "in_progress")

        # Non-destructive safe copy
        copy_meta = copy_project_to_destination(proj, str(self.dest_area))
        proj = self.store.update_project_fields(proj["id"], copy_meta) or proj
        copied_dir = Path(proj["copied_path"])
        self.assertTrue(copied_dir.exists())
        self.assertTrue(self.react_dir.exists())  # original untouched!
        self.assertEqual(copied_dir, self.dest_area / "Personal" / "Cafe_B2B")

        # Check up to date
        diff1 = check_project_changes(proj)
        self.assertEqual(diff1["sync_state"], "up_to_date")
        self.assertEqual(diff1["sync_diff_count"], 0)

        # Modify a source file and detect changes
        time.sleep(0.05)
        (self.react_dir / "src" / "App.tsx").write_text("export const App = () => 1;", encoding="utf-8")
        (self.react_dir / "README.md").write_text("# Cafe B2B", encoding="utf-8")
        diff2 = check_project_changes(proj)
        self.assertEqual(diff2["sync_state"], "changes_detected")
        self.assertEqual(diff2["sync_diff_count"], 2)

        # Sync updates
        sync_res = sync_project_updates(proj)
        self.assertEqual(sync_res["synced_files"], 2)
        self.assertEqual(sync_res["sync_state"], "up_to_date")
        self.assertEqual((copied_dir / "README.md").read_text(encoding="utf-8"), "# Cafe B2B")

        # ZIP backup excluding heavy node_modules
        backup = create_project_zip_backup(proj, exclude_heavy=True, use_subfolder=True)
        zip_path = Path(backup["zip_path"])
        self.assertTrue(zip_path.exists())
        self.assertEqual(zip_path.parent, copied_dir / "Backups")
        with zipfile.ZipFile(zip_path, "r") as zf:
            names = [n.replace("\\", "/") for n in zf.namelist()]
        self.assertIn("package.json", names)
        self.assertFalse(any("node_modules" in n for n in names))

    def test_api_endpoints_and_defaults(self) -> None:
        cfg_resp = self.client.get("/api/config")
        self.assertEqual(cfg_resp.status_code, 200)
        cfg = cfg_resp.json()
        self.assertEqual(cfg["theme"], "dark")
        self.assertEqual(cfg["language"], "en")

        # Update destination & language
        patch_resp = self.client.patch(
            "/api/config",
            json={"destination_path": str(self.dest_area), "language": "fa", "theme": "light"},
        )
        self.assertEqual(patch_resp.status_code, 200)
        self.assertEqual(patch_resp.json()["language"], "fa")
        self.assertEqual(patch_resp.json()["theme"], "light")

        # Scan via API
        scan_resp = self.client.post("/api/scan", json={"roots": [str(self.source_area)], "max_depth": 3})
        self.assertEqual(scan_resp.status_code, 200)
        self.assertEqual(scan_resp.json()["count"], 4)

        # Import & copy via API
        imp_resp = self.client.post(
            "/api/projects",
            json={"projects": scan_resp.json()["candidates"], "copy_to_destination": True},
        )
        self.assertEqual(imp_resp.status_code, 200)
        imported = imp_resp.json()["imported"]
        self.assertEqual(len(imported), 4)

        # Toggle status + notes + backup via API
        first_id = imported[0]["id"]
        upd = self.client.patch(f"/api/projects/{first_id}", json={"status": "completed", "notes": "Done!"})
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.json()["status"], "completed")
        self.assertEqual(upd.json()["notes"], "Done!")

        bkp = self.client.post(f"/api/projects/{first_id}/backup", json={})
        self.assertEqual(bkp.status_code, 200)
        self.assertTrue(Path(bkp.json()["backup"]["zip_path"]).exists())


if __name__ == "__main__":
    unittest.main()
