import tempfile
from pathlib import Path
from fastapi.testclient import TestClient
import pytest
from backend.api import create_app
from backend.config_store import LocalStore


def make_setup(base):
    source = base / 'source'; source.mkdir()
    (source / 'important.txt').write_text('keep')
    workspace = base / 'workspace'; workspace.mkdir()
    copied = workspace / 'copy'; copied.mkdir()
    (copied / 'copy.txt').write_text('delete')
    store = LocalStore(base / 'data')
    store.update_config({'destination_path': str(workspace)})
    p = store.upsert_project({'title': 'Test', 'clean_folder_name': 'Test', 'original_path': str(source), 'project_type': 'Python'})
    store.update_project_fields(p['id'], {'copied_path': str(copied)})
    return store, p['id'], source, workspace, copied


def test_deleting_workspace_copy_leaves_original():
    with tempfile.TemporaryDirectory() as tmp:
        store, pid, source, _, copied = make_setup(Path(tmp))
        c = TestClient(create_app(store))
        assert c.delete(f'/api/projects/{pid}?delete_copy=true').status_code == 200
        assert (source / 'important.txt').read_text() == 'keep'
        assert not copied.exists()
        assert store.get_project(pid) is None


def test_remove_list_only_does_not_touch_files():
    with tempfile.TemporaryDirectory() as tmp:
        store, pid, source, _, copied = make_setup(Path(tmp))
        assert TestClient(create_app(store)).delete(f'/api/projects/{pid}').status_code == 200
        assert source.exists() and copied.exists()


def test_refuses_source_or_workspace_root_or_outside():
    with tempfile.TemporaryDirectory() as tmp:
        base = Path(tmp)
        store, pid, source, workspace, copied = make_setup(base)
        c = TestClient(create_app(store))
        for dangerous in (source, workspace, base):
            store.update_project_fields(pid, {'copied_path': str(dangerous)})
            assert c.delete(f'/api/projects/{pid}?delete_copy=true').status_code == 400
            assert store.get_project(pid) is not None
        assert (source / 'important.txt').exists() and copied.exists()


def test_refuses_other_tracked_source_or_link_inside_copy():
    with tempfile.TemporaryDirectory() as tmp:
        base = Path(tmp)
        store, pid, source, _, copied = make_setup(base)
        (copied / 'another').mkdir()
        second = store.upsert_project({'title': 'Other', 'clean_folder_name': 'Other', 'original_path': str(copied / 'another'), 'project_type': 'Python'})
        c = TestClient(create_app(store))
        assert c.delete(f'/api/projects/{pid}?delete_copy=true').status_code == 400
        store.delete_project(second['id'])
        try:
            (copied / 'link').symlink_to(source, target_is_directory=True)
        except OSError:
            pytest.skip("Symlink creation not permitted on this platform")
        assert c.delete(f'/api/projects/{pid}?delete_copy=true').status_code == 400
        assert (source / 'important.txt').exists() and copied.exists()
