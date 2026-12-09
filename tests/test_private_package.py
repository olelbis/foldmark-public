# SPDX-License-Identifier: GPL-3.0-only
"""Exercise privacy boundaries, immutable provenance, archive integrity and reproducibility."""
import contextlib
import io
import json
from pathlib import Path
import plistlib
import stat
import struct
import sys
import tempfile
import unittest
from unittest import mock
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import private_package as p

NATIVE_CHECKS = p.native_checks
SOURCE_STATE = p.source_state
COMMAND = p.command
GIT_FILE = p.git_file


class PackageTests(unittest.TestCase):
    """Use only disposable synthetic app/material files; native checks are a separate integration."""

    def setUp(self):
        """Create a minimal allowlisted bundle with source-bound reviewed material hashes."""
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.repo = self.root / "repo"
        templates = self.repo / "docs/private-package"
        templates.mkdir(parents=True)
        for name, data in [("UPDATE-RECOVERY.txt", b"recovery guide"), ("PACKAGE-README.txt", b"Read UPDATE-RECOVERY.txt"), ("PACKAGE-REPORT.txt", b"report fields")]:
            (templates / name).write_bytes(data)
        self.app = self.root / "input/Foldmark.app"
        self.materials = self.root / "materials"
        self.materials.mkdir()
        self.sha = "a" * 40
        self.version = "v0.1.0-alpha.18"
        source = 'const Version = "' + self.version + '"\nconst BuildNumber = "18"'
        self.canonical = {"internal/desktop/version.go": source.encode(), "LICENSE": b"proprietary", "assets/brand/TERMS.md": b"brand", "docs/PRIVATE_TEST_TERMS.md": b"terms"}
        for name in p.MATERIALS:
            (self.materials / name).write_bytes(b"input")
        for name, data in [("LICENSE-FOLDMARK.txt", b"proprietary"), ("BRAND-TERMS.txt", b"brand"), ("TERMINI-TEST-PRIVATO.txt", b"terms"), ("NDA-TEST-PRIVATO-editabile.txt", (self.version + " build 18 " + self.sha).encode()), ("NDA-TEST-PRIVATO-da-compilare.pdf", b"%PDF-review-fixture"), ("THIRD-PARTY-NOTICES.txt", b"component 1.0 LICENSE text"), ("COMPONENTS.json", b'[{"name":"component","version":"1.0","scope":"runtime","noticeFiles":["LICENSE"]}]')]:
            (self.materials / name).write_bytes(data)
        for name in p.REQUIRED_APP:
            path = self.app / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b"resource")
        info = {"CFBundleIdentifier": "io.github.olelbis.foldmark", "CFBundleExecutable": "Foldmark", "CFBundleVersion": "18", "CFBundleShortVersionString": "0.1.0"}
        (self.app / "Contents/Info.plist").write_bytes(plistlib.dumps(info).replace(b'<?xml version="1.0" encoding="UTF-8"?>\n', b""))
        self.binary = self.app / "Contents/MacOS/Foldmark"
        self.binary.write_bytes(struct.pack("<II", 0xFEEDFACF, 0x0100000C) + self.sha[:12].encode() + self.version.encode())
        for name in p.LEGAL:
            (self.app / "Contents/Resources/Legal" / name).write_bytes((self.materials / name).read_bytes())
        for patch in [mock.patch.object(p, "REPOSITORY", self.repo), mock.patch.object(p, "source_state", return_value=(self.sha, False, "b" * 64)), mock.patch.object(p, "git_file", side_effect=lambda sha, name: self.canonical[name]), mock.patch.object(p, "command", return_value=self.sha), mock.patch.object(p, "native_checks")]:
            patch.start()
            self.addCleanup(patch.stop)
        files = p.input_files(self.app, self.materials)
        self.identity = {"version": self.version, "build": 18, "sourceRevision": self.sha, "sourceTree": "clean", "executableSHA256": p.digest(files[p.EXECUTABLE]), "files": {n: p.digest(b) for n, b in files.items()}}
        self.record = self.root / "record.json"
        self.record.write_bytes(p.json_bytes(self.identity))
        self.output = self.root / "output"

    def create(self, **options):
        """Create one archive with the real packager and synthetic native inputs."""
        return p.create_package(self.app, self.materials, self.record, options.pop("output", self.output), **options)

    def rewrite(self, archive, transform):
        """Produce a tampered ZIP without extracting any member into the filesystem."""
        altered = self.root / "tampered.zip"
        with zipfile.ZipFile(archive) as src, zipfile.ZipFile(altered, "w") as dst:
            for entry in src.infolist():
                result = transform(entry, src.read(entry))
                if result is not None:
                    dst.writestr(*result)
        return altered

    def test_reproducible_complete_archive_and_checksum(self):
        """Same reviewed bytes/source produce the same ZIP in independent output paths."""
        (self.materials / ".env").write_text("must not ship")
        first = self.create()
        second = self.create(output=self.root / "second")
        self.assertEqual(first.read_bytes(), second.read_bytes())
        manifest = p.verify_archive(first, p.digest(first.read_bytes()))
        self.assertEqual(manifest["purpose"], "private-evaluation-preparation")
        self.assertEqual((first.parent / (first.name + ".sha256")).read_text(), p.digest(first.read_bytes()) + "  " + first.name + "\n")
        self.assertNotIn(str(self.root), json.dumps(manifest))
        with zipfile.ZipFile(first) as src:
            self.assertFalse(any(".env" in n for n in src.namelist()))

    def test_dirty_source_only_allows_explicit_review_and_never_delivery_name(self):
        """Dirty packaging cannot produce a deliverable-looking archive or false clean marker."""
        with mock.patch.object(p, "source_state", return_value=(self.sha, True, "c" * 64)):
            with self.assertRaisesRegex(ValueError, "requires --review"):
                self.create()
            result = self.create(review=True)
        self.assertTrue(result.name.startswith("REVIEW-"))
        self.assertEqual(p.verify_archive(result)["purpose"], "local-review-not-for-delivery")

    def test_changed_material_or_binary_refuses_before_output(self):
        """A stale build record cannot silently certify newly changed package bytes."""
        for path in [self.materials / "Esempio.md", self.binary]:
            with self.subTest(path=path.name):
                original = path.read_bytes()
                path.write_bytes(original + b"changed")
                with self.assertRaisesRegex(ValueError, "differs from reviewed"):
                    self.create()
                path.write_bytes(original)
        self.assertFalse(self.output.exists())

    def test_unexpected_app_source_and_symlink_refused(self):
        """Prevent developer files, new directories and symlinked secrets in the bundle."""
        for name in ["Contents/Resources/editor.js.map", "Contents/Resources/config/draft.json"]:
            file = self.app / name
            file.parent.mkdir(exist_ok=True)
            file.write_bytes(b"not shipped")
            with self.assertRaisesRegex(ValueError, "Unexpected app"):
                self.create()
            file.unlink()
            if file.parent.name == "config":
                file.parent.rmdir()
        file = self.app / "Contents/Resources/iconfile.icns"
        file.unlink()
        file.symlink_to(self.materials / "Esempio.md")
        with self.assertRaisesRegex(ValueError, "symlink"):
            self.create()

    def test_material_symlink_and_missing_bundle_file_refused(self):
        """Do not follow a selected material link or accept an incomplete app."""
        file = self.materials / "Esempio.md"
        file.unlink()
        file.symlink_to(self.binary)
        with self.assertRaises(ValueError):
            self.create()
        file.unlink()
        file.write_bytes(b"input")
        (self.app / "Contents/_CodeSignature/CodeResources").unlink()
        with self.assertRaisesRegex(ValueError, "Incomplete app"):
            self.create()

    def test_output_existing_or_inside_sources_is_preserved(self):
        """Never overwrite existing packages or stage artifacts inside input/source trees."""
        self.output.mkdir()
        marker = self.output / "keep"
        marker.write_bytes(b"untouched")
        with self.assertRaisesRegex(ValueError, "must not exist"):
            self.create()
        self.assertEqual(marker.read_bytes(), b"untouched")
        for output in [self.repo / "new", self.app / "new", self.materials / "new"]:
            with self.assertRaisesRegex(ValueError, "separate"):
                self.create(output=output)

    def test_identity_mismatches_and_unreviewed_source_fail(self):
        """Reject wrong version, source, build, architecture, NDA and legal text."""
        files = p.input_files(self.app, self.materials)
        for key, value in [("sourceRevision", "main"), ("version", "v0.1.0"), ("build", 0), ("sourceTree", "dirty"), ("build", 19), ("executableSHA256", "0" * 64)]:
            with self.subTest(key=key), self.assertRaises(ValueError):
                p.validate_identity(dict(self.identity, **{key: value}), files)
        for name, value in [(p.EXECUTABLE, b"not Mach-O"), ("BRAND-TERMS.txt", b"different"), ("NDA-TEST-PRIVATO-editabile.txt", b"old build"), ("NDA-TEST-PRIVATO-da-compilare.pdf", b"not pdf"), ("COMPONENTS.json", b"[]"), ("THIRD-PARTY-NOTICES.txt", b"missing")]:
            with self.subTest(file=name), self.assertRaises(ValueError):
                p.validate_identity(self.identity, dict(files, **{name: value}))

    def test_embedded_source_map_rejected_even_with_matching_record(self):
        """Go-embedded frontend maps must not bypass the visible bundle allowlist."""
        files = p.input_files(self.app, self.materials)
        files[p.EXECUTABLE] += b'{"sourcesContent":["original source"]}'
        identity = dict(self.identity, executableSHA256=p.digest(files[p.EXECUTABLE]))
        with self.assertRaisesRegex(ValueError, "embedded source map"):
            p.validate_identity(identity, files)

    def test_prior_source_allowed_only_for_review(self):
        """A retained older build is usable for a local fixture, never fresh delivery."""
        with mock.patch.object(p, "source_state", return_value=("b" * 40, False, "b" * 64)):
            with self.assertRaisesRegex(ValueError, "current clean source"):
                self.create()
            self.assertTrue(self.create(review=True).name.startswith("REVIEW-"))

    def test_source_change_during_preparation_refused(self):
        """Detect edits during input inspection rather than labeling a mixed snapshot clean."""
        with mock.patch.object(p, "source_state", side_effect=[(self.sha, False, "before"), (self.sha, False, "after")]):
            with self.assertRaisesRegex(ValueError, "Source changed"):
                p.record_build(self.app, self.materials, self.root / "new-record")
        with mock.patch.object(p, "source_state", side_effect=[(self.sha, False, "before"), (self.sha, False, "after")]):
            with self.assertRaisesRegex(ValueError, "Packaging source changed"):
                self.create()

    def test_zip_traversal_mode_and_case_collisions_refused(self):
        """Reject archive path escapes and executable/symlink metadata before extraction."""
        archive = self.create()
        for mode in [stat.S_IFLNK | 0o777, stat.S_IFREG | 0o777]:
            def bad_mode(entry, data):
                """Keep bytes but replace one mode with an unsafe value."""
                entry.external_attr = mode << 16
                return entry, data
            with self.assertRaisesRegex(ValueError, "Unsafe archive mode"):
                p.verify_archive(self.rewrite(archive, bad_mode))
        def traversal(entry, data):
            """Insert an out-of-root path while retaining the root prefix."""
            if entry.filename.endswith("/Esempio.md"):
                entry.filename = entry.filename.split("/")[0] + "/../secret"
            return entry, data
        with self.assertRaisesRegex(ValueError, "Duplicate|Unexpected"):
            p.verify_archive(self.rewrite(archive, traversal))
        with zipfile.ZipFile(archive) as src:
            entries = [(e, src.read(e)) for e in src.infolist()]
        duplicate = self.root / "duplicate.zip"
        with zipfile.ZipFile(duplicate, "w") as dst:
            for entry, data in entries:
                dst.writestr(entry, data)
            entry = zipfile.ZipInfo(entries[0][0].filename.upper())
            dst.writestr(entry, b"collision")
        with self.assertRaisesRegex(ValueError, "case-colliding"):
            p.verify_archive(duplicate)

    def test_manifest_file_tamper_missing_guide_and_stale_guide(self):
        """Require every file hash and the current canonical guide, including archive bytes."""
        archive = self.create()
        with self.assertRaisesRegex(ValueError, "checksum"):
            p.verify_archive(archive, "0" * 64)
        def altered(entry, data):
            """Change an archived example without updating the manifest."""
            return entry, data + b"changed" if entry.filename.endswith("/Esempio.md") else data
        with self.assertRaisesRegex(ValueError, "Manifest/files"):
            p.verify_archive(self.rewrite(archive, altered))
        def absent(entry, data):
            """Remove the standalone reader guide."""
            return None if entry.filename.endswith("/UPDATE-RECOVERY.txt") else (entry, data)
        with self.assertRaisesRegex(ValueError, "Manifest/files"):
            p.verify_archive(self.rewrite(archive, absent))
        (self.repo / "docs/private-package/UPDATE-RECOVERY.txt").write_bytes(b"new canonical revision")
        with self.assertRaisesRegex(ValueError, "Stale"):
            p.verify_archive(archive)

    def test_failed_archive_verification_leaves_no_finished_artifact(self):
        """A failed self-check cannot leave a deliverable-looking ZIP behind."""
        with mock.patch.object(p, "verify_archive", side_effect=ValueError("injected verification failure")):
            with self.assertRaisesRegex(ValueError, "injected"):
                self.create()
        self.assertFalse(self.output.exists())

    def test_late_checksum_failure_and_concurrent_writer_preserve_output(self):
        """Never expose half an artifact pair or delete another writer's output files."""
        original_open = Path.open
        def full_disk(path, *args, **kwargs):
            """Fail only the staged checksum write after the archive self-check."""
            if path.name.endswith(".sha256"):
                raise OSError("simulated full disk")
            return original_open(path, *args, **kwargs)
        with mock.patch.object(Path, "open", full_disk), self.assertRaisesRegex(OSError, "full disk"):
            self.create()
        self.assertFalse(self.output.exists())
        original_verify = p.verify_archive
        def concurrent_writer(path, *args, **kwargs):
            """Populate the reserved output before promotion, as another process could."""
            manifest = original_verify(path, *args, **kwargs)
            (self.output / "keep").write_bytes(b"another writer")
            return manifest
        with mock.patch.object(p, "verify_archive", concurrent_writer), self.assertRaises(OSError):
            self.create()
        self.assertEqual((self.output / "keep").read_bytes(), b"another writer")
        self.assertEqual([file.name for file in self.output.iterdir()], ["keep"])

    def test_record_preserves_existing_receipt_and_checks_dirty_state(self):
        """Records require clean provenance and exclusive output creation."""
        p.record_build(self.app, self.materials, self.root / "new-record")
        with self.assertRaises(FileExistsError):
            p.record_build(self.app, self.materials, self.record)
        with mock.patch.object(p, "source_state", return_value=(self.sha, True, "b" * 64)):
            with self.assertRaisesRegex(ValueError, "clean source"):
                p.record_build(self.app, self.materials, self.root / "dirty-record")

    def test_native_inspection_requires_adhoc_trimpath_and_arm64(self):
        """Verify native inspection failures without running or re-signing an application."""
        good = "-trimpath=true GOARCH=arm64 GOOS=darwin"
        with mock.patch.object(sys, "platform", "darwin"), mock.patch.object(p, "command", return_value=good), mock.patch.object(p.subprocess, "run", return_value=mock.Mock(stderr="Signature=adhoc")):
            NATIVE_CHECKS(self.app)
        for signature, build in [("Authority=Developer ID", good), ("Signature=adhoc", "GOARCH=amd64")]:
            with mock.patch.object(sys, "platform", "darwin"), mock.patch.object(p, "command", return_value=build), mock.patch.object(p.subprocess, "run", return_value=mock.Mock(stderr=signature)), self.assertRaises(ValueError):
                NATIVE_CHECKS(self.app)
        with mock.patch.object(sys, "platform", "linux"), self.assertRaisesRegex(ValueError, "requires macOS"):
            NATIVE_CHECKS(self.app)

    def test_source_snapshot_records_untracked_links_and_missing_files(self):
        """Detect source-byte changes without following ignored or symlinked user data."""
        (self.repo / "tracked").write_bytes(b"one")
        (self.repo / "link").symlink_to(self.materials / "Esempio.md")
        names = b"tracked\x00link\x00missing\x00"
        with mock.patch.object(p, "command", side_effect=[self.sha, "dirty", self.sha, "dirty"]), mock.patch.object(p.subprocess, "check_output", return_value=names):
            first = SOURCE_STATE()
            (self.repo / "tracked").write_bytes(b"two")
            second = SOURCE_STATE()
        self.assertTrue(first[1])
        self.assertNotEqual(first[2], second[2])
        with mock.patch.object(p.subprocess, "check_output", return_value=" result ") as output:
            self.assertEqual(COMMAND("git", "status"), "result")
            self.assertEqual(output.call_args.args[0], ("git", "status"))
        with mock.patch.object(p.subprocess, "check_output", return_value=b"canonical"):
            self.assertEqual(GIT_FILE(self.sha, "LICENSE"), b"canonical")
        with self.assertRaisesRegex(ValueError, "outside the repository"):
            p.record_build(self.app, self.materials, self.repo / "record")

    def test_archive_rejects_false_delivery_provenance(self):
        """A review manifest cannot claim clean delivery merely by changing its label."""
        archive = self.create()
        def dirty_delivery(entry, data):
            """Alter only provenance; all ordinary payload hashes still match."""
            if entry.filename.endswith("/MANIFEST.json"):
                manifest = json.loads(data)
                manifest["packagingSource"]["dirty"] = True
                data = p.json_bytes(manifest)
            return entry, data
        with self.assertRaisesRegex(ValueError, "Delivery provenance"):
            p.verify_archive(self.rewrite(archive, dirty_delivery))

    def test_cli_create_record_verify_and_error_exit(self):
        """Exercise real argument parsing for each action without invoking user/native apps."""
        args = ["--app", str(self.app), "--materials", str(self.materials)]
        with mock.patch.object(sys, "argv", ["package", "record", *args, "--output", str(self.root / "cli-record")]), contextlib.redirect_stdout(io.StringIO()):
            p.main()
        with mock.patch.object(sys, "argv", ["package", "create", *args, "--record", str(self.record), "--output", str(self.output)]), contextlib.redirect_stdout(io.StringIO()):
            p.main()
        archive = next(self.output.glob("*.zip"))
        with mock.patch.object(sys, "argv", ["package", "verify", str(archive), "--sha256", p.digest(archive.read_bytes())]), contextlib.redirect_stdout(io.StringIO()):
            p.main()
        with mock.patch.object(sys, "argv", ["package", "verify", str(archive), "--sha256", "wrong"]), contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as error:
            p.main()
        self.assertEqual(error.exception.code, 1)

    def policy_fixture(self, version, signing="adhoc-evaluation", purpose="evaluation"):
        """Change only disposable source/app/legal fixtures to a selected contract."""
        self.version = version
        self.canonical["internal/desktop/version.go"] = ('const Version = "' + version + '"\nconst BuildNumber = "18"').encode()
        policy = {"signing": signing, "purpose": purpose}
        if signing == "developer-id":
            policy["teamID"] = "ABCDE12345"
            (self.app / p.TICKET).write_bytes(b"synthetic ticket, not notarization evidence")
        if purpose == "stable":
            replacements = {"TERMINI-TEST-PRIVATO.txt": p.STABLE_TERMS, "NDA-TEST-PRIVATO-editabile.txt": p.STABLE_TEXT, "NDA-TEST-PRIVATO-da-compilare.pdf": p.STABLE_PDF}
            for old, new in replacements.items():
                (self.materials / old).rename(self.materials / new)
            (self.app / "Contents/Resources/Legal/TERMINI-TEST-PRIVATO.txt").rename(self.app / ("Contents/Resources/Legal/" + p.STABLE_TERMS))
            self.canonical["docs/PRIVATE_STABLE_TERMS.md"] = b"terms"
        _, _, agreement, _ = p.contract_names(policy)
        (self.materials / agreement).write_text(version + " build 18 " + self.sha)
        self.binary.write_bytes(struct.pack("<II", 0xFEEDFACF, 0x0100000C) + self.sha[:12].encode() + version.encode())
        files = p.input_files(self.app, self.materials, policy)
        self.identity.update(version=version, distribution=policy, executableSHA256=p.digest(files[p.EXECUTABLE]), files={n: p.digest(b) for n, b in files.items()})
        self.record.write_bytes(p.json_bytes(self.identity))
        templates = self.repo / "docs/private-package"
        original = Path(__file__).resolve().parents[1] / "docs/private-package"
        for name in ["PACKAGE-STABLE-README.txt", "PACKAGE-STABLE-REPORT.txt", "PACKAGE-DEVELOPER-ID-README.txt"]:
            (templates / name).write_bytes((original / name).read_bytes())
        return policy

    def test_beta_adhoc_explicit_policy_and_legacy_boundary(self):
        """Beta evaluation is explicit; old alpha receipts cannot acquire a new channel."""
        policy = self.policy_fixture("v0.1.0-beta.1")
        archive = self.create()
        manifest = p.verify_archive(archive)
        self.assertEqual(manifest["schemaVersion"], 2)
        self.assertEqual(manifest["distribution"], policy)
        with self.assertRaisesRegex(ValueError, "Legacy records"):
            p.distribution({"version": self.version})
        for version in ["v01.1.0-beta.1", "v0.1.0-beta.0", "v0.1.0-rc.1", "v0.1.0-beta.1+metadata"]:
            with self.subTest(version=version), self.assertRaises(ValueError):
                p.distribution({"version": version, "distribution": policy})

    def test_stable_contract_and_extracted_ticket_are_preserved(self):
        """Stable uses separate source-bound terms and verifies reconstructed app bytes."""
        policy = self.policy_fixture("v0.1.0", "developer-id", "stable")
        inspected = []
        def inspect(app, selected):
            """Inspect synthetic extraction, never replace cryptographic native evidence."""
            self.assertEqual(selected, policy)
            self.assertEqual((app / p.TICKET).read_bytes(), b"synthetic ticket, not notarization evidence")
            self.assertEqual((app / "Contents/MacOS/Foldmark").read_bytes(), self.binary.read_bytes())
            self.assertEqual((app / "Contents/MacOS/Foldmark").stat().st_mode & 0o777, 0o755) if app != self.app else None
            inspected.append(app)
        with mock.patch.object(p, "native_checks", side_effect=inspect):
            archive = self.create(signing="developer-id", team_id=policy["teamID"], purpose="stable")
            manifest = p.verify_archive(archive, expected_team_id=policy["teamID"])
        for expected in [None, "ZZZZZ12345"]:
            with self.assertRaisesRegex(ValueError, "independently expected Team ID"):
                p.verify_archive(archive, expected_team_id=expected)
        self.assertEqual(manifest["purpose"], "private-stable-preparation")
        self.assertEqual(len(inspected), 3)
        self.assertFalse(inspected[-1].exists())
        _, files, _ = p.archive_bytes(archive)
        self.assertIn(p.STABLE_TERMS, files)
        self.assertNotIn("TERMINI-TEST-PRIVATO.txt", files)
        self.assertIn(b"PRIVATE", files["README-TEST-PRIVATO.txt"])
        self.assertNotIn(b"ad-hoc signed", files["README-TEST-PRIVATO.txt"])
        for expected in [None, "ZZZZZ12345"]:
            with self.assertRaisesRegex(ValueError, "independently expected Team ID"):
                p.verify_archive(archive, expected_team_id=expected)

    def test_policy_cannot_be_downgraded_by_review(self):
        """Wrong caller policy/team and ad-hoc stable use fail even in REVIEW mode."""
        policy = self.policy_fixture("v0.1.0-beta.1", "developer-id")
        for options in [{}, {"signing": "developer-id", "team_id": "ZZZZZ12345"}]:
            with self.subTest(options=options), self.assertRaisesRegex(ValueError, "policy differs"):
                self.create(review=True, **options)
        archive = self.create(review=True, signing="developer-id", team_id=policy["teamID"])
        manifest = p.verify_archive(archive, expected_team_id=policy["teamID"])
        self.assertEqual(manifest["distribution"], policy)
        self.assertEqual(manifest["purpose"], "local-review-not-for-delivery")
        for version, selected in [("v0.1.0", p.LEGACY_POLICY), ("v0.1.0-alpha.20", policy), ("v0.1.0-beta.1", dict(policy, teamID="injected\"")), ("v0.1.0-beta.1", dict(p.LEGACY_POLICY, teamID="ABCDE12345"))]:
            with self.subTest(version=version), self.assertRaises(ValueError):
                p.distribution({"version": version, "distribution": selected})

    def test_contract_mixing_and_missing_ticket_fail_before_native_trust(self):
        """Archive hashes cannot legitimize a missing ticket or mixed evaluation terms."""
        policy = self.policy_fixture("v0.1.0", "developer-id", "stable")
        files = p.input_files(self.app, self.materials, policy)
        for altered in [dict(files, **{"TERMINI-TEST-PRIVATO.txt": b"evaluation"}), {n: b for n, b in files.items() if n != "Foldmark.app/" + p.TICKET}]:
            with self.assertRaisesRegex(ValueError, "selected use/signing contract"):
                p.validate_identity(self.identity, altered)
        with mock.patch.object(p, "git_file", side_effect=lambda sha, name: b"different" if name == "docs/PRIVATE_STABLE_TERMS.md" else self.canonical[name]), self.assertRaisesRegex(ValueError, "Canonical legal"):
            self.create(signing="developer-id", team_id=policy["teamID"], purpose="stable")

    def test_native_developer_policy_fails_on_missing_runtime_timestamp_debug_or_ticket(self):
        """Use fake inspection responses to exercise refusal; no signed app is created."""
        policy = {"signing": "developer-id", "purpose": "evaluation", "teamID": "ABCDE12345"}
        good = "CodeDirectory flags=0x10000(runtime)\nTeamIdentifier=ABCDE12345\nTimestamp=Nov 30 2026\n"
        (self.app / p.TICKET).write_bytes(b"synthetic ticket")
        for details, entitlements, ticket_error in [(good, {}, False), (good.replace("ABCDE12345", "ZZZZZ12345"), {}, False), (good.replace("0x10000", "0x2"), {}, False), (good.replace("Timestamp=Nov 30 2026", ""), {}, False), (good, {"com.apple.security.get-task-allow": True}, False), (good, {}, True)]:
            calls = []
            def inspect(*args):
                """Return controlled signature metadata or reject the ticket validator."""
                calls.append(args)
                if "--entitlements" in args:
                    return mock.Mock(stdout=plistlib.dumps(entitlements))
                if "--verbose=4" in args:
                    return mock.Mock(stderr=details.encode())
                if "stapler" in args and ticket_error:
                    raise p.subprocess.CalledProcessError(65, args)
                return mock.Mock(stdout=b"", stderr=b"")
            with mock.patch.object(sys, "platform", "darwin"), mock.patch.object(p, "command", return_value="-trimpath=true GOARCH=arm64 GOOS=darwin"), mock.patch.object(p, "offline_inspect", side_effect=inspect):
                if details == good and not entitlements and not ticket_error:
                    NATIVE_CHECKS(self.app, policy)
                    self.assertIn(policy["teamID"], calls[0][-2])
                    self.assertIn("1.2.840.113635.100.6.1.13", calls[0][-2])
                else:
                    with self.assertRaises((ValueError, p.subprocess.CalledProcessError)):
                        NATIVE_CHECKS(self.app, policy)

    def test_native_archive_validation_is_not_a_manifest_claim(self):
        """A valid hash inventory cannot bypass rejection of reconstructed native bytes."""
        policy = self.policy_fixture("v0.1.0-beta.1", "developer-id")
        archive = self.create(signing="developer-id", team_id=policy["teamID"])
        with mock.patch.object(p, "native_checks", side_effect=ValueError("ticket rejected")), self.assertRaisesRegex(ValueError, "ticket rejected"):
            p.verify_archive(archive, expected_team_id=policy["teamID"])
        def signature_lie(entry, data):
            """Change schema metadata only, without altering ordinary payload hashes."""
            if entry.filename.endswith("MANIFEST.json"):
                value = json.loads(data)
                value["signature"] = "ad hoc (not Developer ID/notarized)"
                data = p.json_bytes(value)
            return entry, data
        with self.assertRaisesRegex(ValueError, "Signature label"):
            p.verify_archive(self.rewrite(archive, signature_lie), expected_team_id=policy["teamID"])

    def test_offline_inspector_denies_network_and_has_no_mutation_verbs(self):
        """The process wrapper must prohibit network, with no signing/upload operation."""
        with mock.patch.object(p.subprocess, "run", return_value="result") as run:
            self.assertEqual(p.offline_inspect("/usr/bin/xcrun", "stapler", "validate", "fixture.app"), "result")
        args = run.call_args.args[0]
        self.assertIn("(deny network*)", args[2])
        self.assertNotIn("staple", args)
        self.assertNotIn("notarytool", args)

    def test_record_cannot_seal_native_inspection_drift(self):
        """Refuse a source-stable record if inspected app/material bytes changed."""
        def mutate(*args):
            """Simulate a concurrent material edit during native inspection."""
            (self.materials / "Esempio.md").write_bytes(b"changed")
        with mock.patch.object(p, "native_checks", side_effect=mutate), self.assertRaisesRegex(ValueError, "Inputs changed"):
            p.record_build(self.app, self.materials, self.root / "new-record")

    def test_developer_beta_cli_requires_matching_external_policy(self):
        """Exercise all CLI policy arguments on synthetic beta bytes without native signing."""
        self.policy_fixture("v0.1.0-beta.1", "developer-id")
        receipt = self.root / "cli-developer-record"
        args = ["--app", str(self.app), "--materials", str(self.materials), "--signing-policy", "developer-id", "--expected-team-id", "ABCDE12345", "--package-purpose", "evaluation"]
        with mock.patch.object(sys, "argv", ["package", "record", *args, "--output", str(receipt)]), contextlib.redirect_stdout(io.StringIO()):
            p.main()
        with self.assertRaisesRegex(ValueError, "differs from reviewed" ):
            self.create(review=True)
        with mock.patch.object(sys, "argv", ["package", "create", *args, "--record", str(receipt), "--output", str(self.output)]), contextlib.redirect_stdout(io.StringIO()):
            p.main()
        archive = next(self.output.glob("*.zip"))
        with mock.patch.object(sys, "argv", ["package", "verify", str(archive), "--sha256", p.digest(archive.read_bytes()), "--expected-team-id", "ABCDE12345"]), contextlib.redirect_stdout(io.StringIO()):
            p.main()

    def test_new_schema_instructions_cannot_switch_to_alpha_exceptions(self):
        """Even matching manifest hashes cannot replace the policy-specific instructions."""
        policy = self.policy_fixture("v0.1.0-beta.1", "developer-id")
        archive = self.create(signing="developer-id", team_id=policy["teamID"])
        changed = b"Read UPDATE-RECOVERY.txt; use the alpha exception instead"
        def replace_instructions(entry, data):
            """Forge a self-consistent payload inventory around inappropriate instructions."""
            if entry.filename.endswith("/README-TEST-PRIVATO.txt"):
                data = changed
            if entry.filename.endswith("/MANIFEST.json"):
                value = json.loads(data)
                value["files"]["README-TEST-PRIVATO.txt"] = p.digest(changed)
                data = p.json_bytes(value)
            return entry, data
        with self.assertRaisesRegex(ValueError, "Instructions"):
            p.verify_archive(self.rewrite(archive, replace_instructions), expected_team_id=policy["teamID"])


    def gpl_fixture(self, version="v0.1.0-beta.2", **options):
        """Prepare committed-tree/source-companion fixtures without real binary/source claims."""
        self.version = version
        policy = dict(p.LEGACY_POLICY, codeLicense=p.GPL_LICENSE, **options)
        if policy["signing"] == "developer-id":
            (self.app / p.TICKET).write_bytes(b"synthetic ticket, not notarization evidence")
        self.canonical["internal/desktop/version.go"] = ('const Version = "' + self.version + '"\nconst BuildNumber = "18"').encode()
        gpl = (Path(__file__).resolve().parents[1] / "LICENSE").read_bytes()
        self.canonical.update({"LICENSE": gpl, "LICENSES/GPL-3.0-only.txt": gpl, "docs/GPL_DISTRIBUTION.md": b"Build from project source with exact dependency versions"})
        self.addCleanup(mock.patch.stopall)
        mock.patch.object(p, "project_sources", return_value=list(self.canonical)).start()
        (self.materials / "LICENSE-FOLDMARK.txt").write_bytes(gpl)
        (self.materials / p.GPL_GUIDE).write_bytes(self.canonical["docs/GPL_DISTRIBUTION.md"])
        (self.materials / "THIRD-PARTY-NOTICES.txt").write_text(p.GPL_NOTICE_HEADER + "component 1.0 MIT source notice")
        old = self.app / "Contents/Resources/Legal/TERMINI-TEST-PRIVATO.txt"
        old.unlink()
        for name in p.GPL_LEGAL:
            (self.app / "Contents/Resources/Legal" / name).write_bytes((self.materials / name).read_bytes())
        self.binary.write_bytes(struct.pack("<II", 0xFEEDFACF, 0x0100000C) + self.sha[:12].encode() + self.version.encode())
        sources = {"project/" + name: data for name, data in self.canonical.items()}
        sources.update({"third-party/component/main.go": b"package component", "third-party/component/LICENSE": b"MIT source notice"})
        self.source_bytes(sources)
        receipt = {"schemaVersion": 1, "codeLicense": p.GPL_LICENSE, "sourceRevision": self.sha, "archiveSHA256": p.digest((self.materials / "SOURCE-CODE.zip").read_bytes()), "dependencySources": [{"name": "component", "version": "1.0", "prefix": "third-party/component/"}]}
        (self.materials / "SOURCE-RECORD.json").write_bytes(p.json_bytes(receipt))
        files = p.input_files(self.app, self.materials, policy)
        self.identity.update(version=self.version, distribution=policy, executableSHA256=p.digest(files[p.EXECUTABLE]), files={name: p.digest(data) for name, data in files.items()})
        self.record.write_bytes(p.json_bytes(self.identity))
        templates = Path(__file__).resolve().parents[1] / "docs/private-package"
        names = ["PACKAGE-GPL-README.txt"]
        if policy["purpose"] == "stable":
            names.append("PACKAGE-GPL-STABLE-REPORT.txt")
        for name in names:
            (self.repo / "docs/private-package" / name).write_bytes((templates / name).read_bytes())
        return policy, sources

    def source_bytes(self, files, unsafe=None):
        """Write controlled ZIP regular-file or hostile-mode entries for source-boundary checks."""
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w") as archive:
            for name, data in files.items():
                entry = zipfile.ZipInfo(name)
                entry.create_system = 3
                entry.external_attr = (stat.S_IFLNK | 0o777 if name == unsafe else stat.S_IFREG | 0o644) << 16
                archive.writestr(entry, data)
        data = buffer.getvalue()
        (self.materials / "SOURCE-CODE.zip").write_bytes(data)
        return data

    def test_gpl_source_companion_and_legacy_terms_never_mix(self):
        """GPL packaging on synthetic inputs retains source rights and excludes old NDA/expiry materials."""
        policy, _ = self.gpl_fixture()
        archive = self.create()
        value = p.verify_archive(archive, p.digest(archive.read_bytes()))
        self.assertEqual(value["schemaVersion"], 4)
        self.assertEqual(value["distribution"], policy)
        with zipfile.ZipFile(archive) as src:
            names = [name.split("/", 1)[1] for name in src.namelist()]
            self.assertIn("SOURCE-CODE.zip", names)
            self.assertFalse(any("NDA-" in name or "TERMINI-" in name for name in names))
        self.assertEqual(archive.read_bytes(), self.create(output=self.root / "repeated").read_bytes())
        recorded = self.root / "gpl-record.json"
        p.record_build(self.app, self.materials, recorded)
        self.assertEqual(json.loads(recorded.read_bytes())["distribution"]["codeLicense"], p.GPL_LICENSE)
        files = p.input_files(self.app, self.materials, policy)
        stale = dict(files, **{"THIRD-PARTY-NOTICES.txt": b"component 1.0 proprietary original code", "Foldmark.app/Contents/Resources/Legal/THIRD-PARTY-NOTICES.txt": b"component 1.0 proprietary original code"})
        with self.assertRaisesRegex(ValueError, "preamble"):
            p.validate_identity(self.identity, stale)
        for name in ["NDA-TEST-PRIVATO-editabile.txt", "TERMINI-TEST-PRIVATO.txt"]:
            with self.subTest(extra=name), self.assertRaisesRegex(ValueError, "Files do not match"):
                p.validate_identity(self.identity, dict(files, **{name: b"no redistribution"}))

    def test_gpl_installation_guide_matches_archive_identity(self):
        """Create and verify a beta fixture, then reject a rehashed guide for another build."""
        self.gpl_fixture("v0.1.0-beta.4")
        archive = self.create(review=True)
        manifest = p.verify_archive(archive, p.digest(archive.read_bytes()))
        _, files, _ = p.archive_bytes(archive)
        self.assertIn(b"INSTALLATION.txt", files["README-TEST-PRIVATO.txt"])
        self.assertNotIn(b"PUBLIC_BETA_INSTALLATION.md", files["README-TEST-PRIVATO.txt"])
        guide = files["INSTALLATION.txt"]
        self.assertIn(f"v0.1.0-beta.4 / build 18 / source {self.sha}".encode(), guide)
        self.assertIn((archive.name + ".sha256").encode(), guide)
        self.assertIn(b"adhoc-evaluation", guide)
        self.assertIn(b"NOT FOR DELIVERY", guide)
        for replacement in [None, guide.replace(b"build 18", b"build 17"), guide.replace(b"adhoc-evaluation", b"developer-id")]:
            def change(entry, data):
                """Rehash altered members so the independent guide check must reject them."""
                if entry.filename.endswith("/INSTALLATION.txt"):
                    return None if replacement is None else (entry, replacement)
                if entry.filename.endswith("/MANIFEST.json"):
                    manifest_files = dict(manifest["files"])
                    if replacement is None:
                        del manifest_files["INSTALLATION.txt"]
                    else:
                        manifest_files["INSTALLATION.txt"] = p.digest(replacement)
                    data = p.json_bytes(dict(manifest, files=manifest_files))
                return entry, data

            with self.subTest(replacement=replacement is not None):
                with self.assertRaisesRegex(ValueError, "installation guide|Instructions do not match"):
                    p.verify_archive(self.rewrite(archive, change))

    def test_public_gpl_stable_package_and_report(self):
        """Run record/create/verify over disposable GPL stable inputs and reviewed notices."""
        team = "ABCDE12345"
        policy, _ = self.gpl_fixture("v0.1.0", signing="developer-id", purpose="stable", teamID=team)
        options = {"signing": "developer-id", "purpose": "stable", "team_id": team}
        recorded = self.root / "disposable-stable-record.json"
        with self.assertRaisesRegex(ValueError, "Stable use requires Developer ID"):
            p.record_build(self.app, self.materials, recorded, purpose="stable")
        self.assertFalse(recorded.exists())
        ticket = self.app / p.TICKET
        ticket_bytes = ticket.read_bytes()
        ticket.unlink()
        with self.assertRaisesRegex(ValueError, "Incomplete app"):
            p.record_build(self.app, self.materials, recorded, **options)
        self.assertFalse(recorded.exists())
        ticket.write_bytes(ticket_bytes)
        p.record_build(self.app, self.materials, recorded, **options)
        self.record = recorded
        with self.assertRaisesRegex(ValueError, "policy differs"):
            self.create(review=True, **dict(options, team_id="ZZZZZ12345"))
        archive = self.create(review=True, **options)
        repeated = self.create(review=True, output=self.root / "second-stable-output", **options)
        self.assertEqual(archive.read_bytes(), repeated.read_bytes())
        self.assertTrue(archive.name.startswith("REVIEW-"))
        digest = p.digest(archive.read_bytes())
        checksum = (archive.parent / (archive.name + ".sha256")).read_text()
        self.assertEqual(checksum, digest + "  " + archive.name + "\n")
        with self.assertRaisesRegex(ValueError, "independently expected Team ID"):
            p.verify_archive(archive, digest, expected_team_id="ZZZZZ12345")
        manifest = p.verify_archive(archive, digest, expected_team_id=team)
        self.assertEqual(manifest["distribution"], policy)
        self.assertEqual(manifest["schemaVersion"], 4)
        self.assertEqual(manifest["purpose"], "local-review-not-for-delivery")
        _, files, _ = p.archive_bytes(archive)
        self.assertIn("SOURCE-CODE.zip", files)
        self.assertIn("SOURCE-RECORD.json", files)
        self.assertIn("UPDATE-RECOVERY.txt", files)
        self.assertEqual(files["Foldmark.app/" + p.TICKET], ticket_bytes)
        self.assertFalse(set(files) & {p.STABLE_TERMS, p.STABLE_TEXT, p.STABLE_PDF})
        guide = files["INSTALLATION.txt"]
        self.assertIn(b"Signing policy: developer-id", guide)
        self.assertIn(b"Package purpose: stable", guide)
        self.assertIn(team.encode(), guide)
        self.assertNotIn(b"codesign --force", guide)
        report = files["REPORT-TEST.md"]
        self.assertNotIn(b"received private channel", report)
        self.assertIn(b"GitHub Issues", report)

    def test_gpl_source_receipt_identity_and_tree_refusals(self):
        """Source hashes alone cannot bless a stale commit, altered GPL or incomplete tree."""
        policy, sources = self.gpl_fixture()
        files = p.input_files(self.app, self.materials, policy)
        components = json.loads(files["COMPONENTS.json"])
        original = json.loads(files["SOURCE-RECORD.json"])
        for key, value in [("sourceRevision", "f" * 40), ("codeLicense", "MIT"), ("archiveSHA256", "0" * 64), ("dependencySources", []), ("unrelatedPrivateField", "refuse")]:
            with self.subTest(key=key), self.assertRaises(ValueError):
                p.validate_corresponding_source(self.sha, dict(files, **{"SOURCE-RECORD.json": p.json_bytes(dict(original, **{key: value}))}), components)
        self.canonical["LICENSE"] += b" extra restriction"
        with self.assertRaisesRegex(ValueError, "canonical"):
            p.gpl_source(self.sha)

    def test_gpl_source_payload_rejects_traversal_links_and_missing_preferred_source(self):
        """Self-consistent source checksums do not bypass source safety or component coverage."""
        policy, sources = self.gpl_fixture()
        files = p.input_files(self.app, self.materials, policy)
        receipt = json.loads(files["SOURCE-RECORD.json"])
        components = json.loads(files["COMPONENTS.json"])
        cases = [dict(sources, **{"project/../escape": b"bad"}), dict(sources, **{"project/.git/config": b"private"}), dict(sources, **{"project/LICENSE": b"altered"}), {name: data for name, data in sources.items() if name != "project/LICENSE"}, {name: data for name, data in sources.items() if not name.endswith("main.go")}, {name: data for name, data in sources.items() if name != "third-party/component/LICENSE"}]
        for index, changed in enumerate(cases):
            data = self.source_bytes(changed)
            candidate = dict(files, **{"SOURCE-CODE.zip": data, "SOURCE-RECORD.json": p.json_bytes(dict(receipt, archiveSHA256=p.digest(data)))})
            with self.subTest(case=index), self.assertRaises(ValueError):
                p.validate_corresponding_source(self.sha, candidate, components)
        data = self.source_bytes(sources, unsafe="project/LICENSE")
        with self.assertRaisesRegex(ValueError, "mode"):
            p.validate_corresponding_source(self.sha, dict(files, **{"SOURCE-CODE.zip": data, "SOURCE-RECORD.json": p.json_bytes(dict(receipt, archiveSHA256=p.digest(data)))}), components)



if __name__ == "__main__":
    unittest.main()
