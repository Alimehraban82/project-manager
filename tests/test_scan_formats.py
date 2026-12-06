import tempfile
from pathlib import Path
from fastapi.testclient import TestClient
from backend.api import create_app
from backend.config_store import LocalStore


def test_selectable_formats_and_config():
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp) / 'roots'
        root.mkdir()
        for name, file in [('word', 'report.docx'), ('model', 'weights.safetensors'), ('custom', 'model.xyz'), ('web', 'package.json')]:
            folder = root / name
            folder.mkdir()
            (folder / file).write_text('{}')
        client = TestClient(create_app(LocalStore(Path(tmp) / 'data')))
        assert client.patch('/api/config', json={'scan_formats': ['.docx', '.xyz']}).status_code == 200
        assert set(client.get('/api/config').json()['scan_formats']) == {'.docx', '.xyz'}
        res = client.post('/api/scan', json={'roots': [str(root)]}).json()
        assert {Path(x['original_path']).name for x in res['candidates']} == {'word', 'custom'}
        res = client.post('/api/scan', json={'roots': [str(root)], 'formats': ['.safetensors', 'package.json']}).json()
        assert {Path(x['original_path']).name for x in res['candidates']} == {'model', 'web'}
        assert client.post('/api/scan', json={'roots': [str(root)], 'formats': []}).json()['count'] == 0


def test_legacy_university_migration_keeps_paths():
    with tempfile.TemporaryDirectory() as tmp:
        base = Path(tmp)
        store = LocalStore(base / 'data')
        project = store.upsert_project({'title': 'Legacy', 'clean_folder_name': 'Legacy', 'original_path': str(base / 'source'), 'project_type': 'University / Academic', 'category': 'University', 'copied_path': str(base / 'copy')})
        store.update_config({'custom_categories': ['Personal', 'University', 'Other']})
        migrated = LocalStore(base / 'data')
        saved = migrated.get_project(project['id'])
        assert saved['category'] == 'Other'
        assert saved['project_type'] == 'General / Other'
        assert saved['original_path'] == project['original_path']
        assert saved['copied_path'] == project['copied_path']
        assert 'University' not in migrated.get_config()['custom_categories']
