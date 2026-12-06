import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

from backend.workspace_ops import create_project_zip_backup


class BackupSafetyTests(unittest.TestCase):
    def test_compression_and_archive_contents(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'asset.png').write_bytes(b'already compressed' * 100)
            (root / 'code.py').write_bytes(b'print(1)\n' * 100)
            project = {'title': 'Test', 'original_path': str(root)}
            result = create_project_zip_backup(project)
            with zipfile.ZipFile(result['zip_path']) as z:
                self.assertIsNone(z.testzip())
                self.assertEqual(z.getinfo('asset.png').compress_type, zipfile.ZIP_STORED)
                self.assertEqual(z.getinfo('code.py').compress_type, zipfile.ZIP_DEFLATED)
                self.assertEqual(z.read('code.py'), (root / 'code.py').read_bytes())

    def test_write_failure_does_not_leave_finished_archive(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'code.py').write_text('hello')
            with patch.object(zipfile.ZipFile, 'open', side_effect=OSError('read failed')):
                with self.assertRaises(OSError):
                    create_project_zip_backup({'title': 'Test', 'original_path': str(root)})
            self.assertEqual(list((root / 'Backups').iterdir()), [])
