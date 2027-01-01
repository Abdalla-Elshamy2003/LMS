import importlib.util
import io
import os
from pathlib import Path
import sys
import tarfile
import tempfile
import unittest
from unittest import mock

spec = importlib.util.spec_from_file_location('contabo_deploy', Path(__file__).parents[1] / 'deploy.py')
deployment = importlib.util.module_from_spec(spec)
spec.loader.exec_module(deployment)


class DeploymentBoundaries(unittest.TestCase):
    def test_only_scoped_commands_are_accepted(self):
        self.assertIsNone(deployment.parse_command('status'))
        commit = 'a' * 40
        self.assertEqual(deployment.parse_command('deploy ' + commit), commit)
        for command in ['bash', 'deploy main', 'deploy ' + commit + '; id', 'deploy ' + commit + '\n', 'scp -t /root']:
            with self.subTest(command=command), self.assertRaises(ValueError):
                deployment.parse_command(command)

    def archive(self, path, name, kind=None):
        with tarfile.open(path, 'w:gz') as output:
            entry = tarfile.TarInfo(name)
            if kind:
                entry.type = kind
                entry.linkname = '/opt/lms/shared/.env'
                output.addfile(entry)
            else:
                content = b'approved source'
                entry.size = len(content)
                output.addfile(entry, io.BytesIO(content))

    def test_paths_links_and_private_files_cannot_escape_source(self):
        for name, kind in [('../shared/.env', None), ('/root/.ssh/authorized_keys', None),
                           ('backend/../secrets', None), ('frontend\\escape', None),
                           ('.env', None), ('output/credentials.json', None),
                           ('backend/data-link', tarfile.SYMTYPE), ('frontend/link', tarfile.LNKTYPE)]:
            with self.subTest(name=name), tempfile.TemporaryDirectory() as folder:
                root = Path(folder)
                self.archive(root / 'source.tgz', name, kind)
                target = root / 'release'
                target.mkdir()
                with self.assertRaises(ValueError):
                    deployment.extract_source(root / 'source.tgz', target)
                self.assertEqual(list(target.iterdir()), [])

    def test_regular_source_extracts_with_readable_permissions(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            self.archive(root / 'source.tgz', 'backend/src/source.java')
            target = root / 'release'
            target.mkdir()
            deployment.extract_source(root / 'source.tgz', target)
            self.assertEqual((target / 'backend/src/source.java').read_bytes(), b'approved source')

    def test_missing_database_roles_stop_the_deployment_with_instructions(self):
        every = ['s1_receipt_intake', 's1_receipt_scan_worker', 's1_receipt_monitor', 's1_receipt_alert_delivery',
                 's1_receipt_conclusive_authority', 's1_receipt_recovery_reviewer']
        with mock.patch.object(deployment.subprocess, 'check_output', return_value='\n'.join(every) + '\n'):
            deployment.require_receipt_roles()
        with mock.patch.object(deployment.subprocess, 'check_output', return_value='\n'.join(every[:-1])):
            with self.assertRaisesRegex(RuntimeError, 's1_receipt_recovery_reviewer.*receipt-roles.sql'):
                deployment.require_receipt_roles()

    def test_old_releases_go_but_the_live_one_the_previous_one_and_backups_stay(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            for name in ['releases', 'incoming', 'backups']:
                (root / name).mkdir()
            commits = [str(n) * 40 for n in range(7)]
            for age, commit in enumerate(commits):
                release = root / 'releases' / ('github-' + commit)
                release.mkdir()
                marker = release / '.source-commit'
                marker.write_text(commit)
                os.utime(marker, (1_000_000 - age, 1_000_000 - age))
                (root / 'incoming' / (commit + '.tar.gz')).write_bytes(b'x')
                (root / 'backups' / ('before-' + commit[:12] + '.dump')).write_bytes(b'x')
            (root / 'releases/manual').mkdir()
            previous = root / 'releases' / ('github-' + commits[5])
            with mock.patch.object(deployment, 'ROOT', root), mock.patch.object(deployment.subprocess, 'run') as run:
                deployment.prune({root / 'releases' / ('github-' + commits[0]), previous})
            self.assertEqual(sorted(p.name for p in (root / 'releases').iterdir()),
                             sorted(['github-' + commits[n] for n in (0, 1, 2, 5)] + ['manual']))
            self.assertEqual(len(list((root / 'incoming').iterdir())), 4)
            self.assertEqual(len(list((root / 'backups').iterdir())), 7)
            self.assertEqual(run.call_count, 3)


if __name__ == '__main__':
    unittest.main()
