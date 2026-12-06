import tempfile
from pathlib import Path
from fastapi.testclient import TestClient
from backend.api import create_app
from backend.config_store import LocalStore


def test_onboarding_persists_and_contents_are_read_only():
    with tempfile.TemporaryDirectory() as tmp:
        base = Path(tmp)
        source = base / 'project'
        source.mkdir()
        (source / 'nested').mkdir()
        (source / 'main.py').write_text('hello')
        store = LocalStore(base / 'data')
        client = TestClient(create_app(store))
        assert client.get('/api/config').json()['onboarding_completed'] is False
        assert client.patch('/api/config', json={'onboarding_completed': True}).json()['onboarding_completed'] is True
        assert LocalStore(base / 'data').get_config()['onboarding_completed'] is True
        project = store.upsert_project({'title': 'Project', 'clean_folder_name': 'Project', 'original_path': str(source), 'project_type': 'Python'})
        response = client.get(f'/api/projects/{project["id"]}/contents')
        assert response.status_code == 200
        assert {entry['name'] for entry in response.json()['entries']} == {'nested', 'main.py'}
        assert (source / 'main.py').read_text() == 'hello'
