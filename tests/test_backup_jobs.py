import time
import tempfile
import zipfile
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
from backend.api import create_app
from backend.config_store import LocalStore


def test_backup_job_integrity_and_browse_boundaries():
    with tempfile.TemporaryDirectory() as tmp:
        base = Path(tmp)
        root = base / 'project'
        root.mkdir()
        (root / 'nested').mkdir()
        payload = b'abcdef' * (2 * 1024 * 1024)
        (root / 'nested' / 'test.py').write_bytes(payload)
        store = LocalStore(base / 'data')
        proj = store.upsert_project({'title': 'Sample', 'clean_folder_name': 'Sample', 'original_path': str(root), 'project_type': 'Python'})
        client = TestClient(create_app(store))
        nested = client.get(f'/api/projects/{proj["id"]}/contents', params={'relative':'nested'})
        assert nested.status_code == 200
        assert nested.json()['entries'][0]['name'] == 'test.py'
        assert client.get(f'/api/projects/{proj["id"]}/contents', params={'relative':'..'}).status_code == 400
        with patch('backend.api.webbrowser.open', return_value=True) as browser:
            assert client.post('/api/system/contact-developer').status_code == 200
            browser.assert_called_once_with('https://web.telegram.org/k/#@alimehraban2237')
        started = client.post(f'/api/projects/{proj["id"]}/backup-jobs').json()
        deadline = time.monotonic() + 20
        while time.monotonic() < deadline:
            job = client.get('/api/backup-jobs/' + started['job_id']).json()
            if job['state'] in ('completed', 'error'):
                break
            time.sleep(0.02)
        assert job['state'] == 'completed', job
        assert job['processed'] == len(payload) == job['total']
        with zipfile.ZipFile(job['result']['details']['zip_path']) as z:
            assert z.testzip() is None
            assert z.read('nested/test.py') == payload
