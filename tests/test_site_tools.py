# SPDX-License-Identifier: GPL-3.0-only
"""Exercise the public publishing boundary and the actual staged HTTP artifact."""

from pathlib import Path
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import site_tools


class SiteTests(unittest.TestCase):
    """Keep private files out of the site and catch broken publishing artifacts."""

    def setUp(self) -> None:
        """Create an isolated source tree with public assets and private material."""
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.repository = self.root / "repo"
        self.output = self.root / "output"
        for name, content in {
            "site/index.html": '<h1 id="home">Foldmark</h1><a href="#home">Home</a><link href="styles.css"><img src="assets/mascot.png" alt="Fox">',
            "site/styles.css": "body { color: #152b3a; }",
            "site/.nojekyll": "",
            "LICENSE": "GPL licence fixture",
            "assets/brand/TERMS.md": "separate brand fixture",
            "assets/brand/mascot.png": "image fixture",
            "assets/brand/app-icon.png": "icon fixture",
            "docs/screenshots/m4-file-menu-native-2026-11-26.jpg": "current Visual screenshot fixture",
            "docs/screenshots/m3-current-main-markdown-2026-11-11.jpg": "current Markdown screenshot fixture",
            "docs/screenshots/m3-current-main-images-2026-11-11.jpg": "current local image screenshot fixture",
            "docs/private-notes.md": "must never be published",
            "site/internal-notes.txt": "must never be published",
        }.items():
            path = self.repository / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(content)

    def test_only_allowlisted_files_are_published(self) -> None:
        """Exclude private notes even when a file is placed under the site folder."""
        site_tools.stage_site(self.repository, self.output)
        actual = {str(path.relative_to(self.output)) for path in self.output.rglob("*") if path.is_file()}
        self.assertEqual(actual, {
            "index.html", ".nojekyll", "styles.css", "LICENSE.txt", "BRAND-TERMS.txt", "assets/mascot.png", "assets/app-icon.png",
            "assets/m4-file-menu-native-2026-11-26.jpg",
            "assets/m3-current-main-markdown-2026-11-11.jpg",
            "assets/m3-current-main-images-2026-11-11.jpg",
        })
        site_tools.validate_site(self.output)

    def test_refuses_to_overwrite_an_existing_artifact(self) -> None:
        """Protect existing output instead of deleting or silently mixing files."""
        site_tools.stage_site(self.repository, self.output)
        with self.assertRaisesRegex(ValueError, "empty"):
            site_tools.stage_site(self.repository, self.output)

    def test_refuses_symlinked_public_source(self) -> None:
        """Prevent a public-file name from redirecting outside the checked source."""
        source = self.repository / "assets/brand/mascot.png"
        source.unlink()
        source.symlink_to(self.repository / "docs/private-notes.md")
        with self.assertRaisesRegex(ValueError, "inside"):
            site_tools.stage_site(self.repository, self.output)

    def test_broken_links_and_unsafe_references_fail(self) -> None:
        """Detect missing assets, anchors, path escapes, and executable content."""
        site_tools.stage_site(self.repository, self.output)
        for html in (
            '<img src="missing.png" alt="Missing">',
            '<a href="#absent">Missing anchor</a>',
            '<a href="../private-notes.md">Escape</a>',
            '<a href="javascript:alert(1)">Unsafe</a>',
            '<script src="styles.css"></script>',
            '<img src="assets/mascot.png">',
        ):
            with self.subTest(html=html):
                (self.output / "index.html").write_text(html)
                with self.assertRaises(ValueError):
                    site_tools.validate_site(self.output)

    def test_missing_public_source_fails(self) -> None:
        """Stop a build rather than publish an artifact with missing brand assets."""
        (self.repository / "assets/brand/app-icon.png").unlink()
        with self.assertRaisesRegex(ValueError, "Missing public source"):
            site_tools.stage_site(self.repository, self.output)

    def test_source_directory_cannot_be_an_output(self) -> None:
        """Protect tracked source from accidental staging into the source tree."""
        for output in (self.repository, self.repository / "site"):
            with self.subTest(output=output):
                with self.assertRaisesRegex(ValueError, "separate"):
                    site_tools.stage_site(self.repository, output)

    def test_missing_entry_page_fails_validation(self) -> None:
        """Require an entry page rather than accepting an empty output folder."""
        with self.assertRaisesRegex(ValueError, "Missing index"):
            site_tools.validate_site(self.output)

    def test_command_builds_a_complete_checked_artifact(self) -> None:
        """Exercise argument handling and the complete command used by CI."""
        arguments = ["site_tools.py", "--output", str(self.output), "--smoke"]
        script = str(self.repository / "scripts/site_tools.py")
        with mock.patch.object(sys, "argv", arguments), mock.patch.object(site_tools, "__file__", script):
            site_tools.main()
        self.assertTrue((self.output / "index.html").is_file())

    def test_staged_site_passes_http_smoke(self) -> None:
        """Verify served routes and content types from a real local HTTP server."""
        site_tools.stage_site(self.repository, self.output)
        site_tools.smoke_site(self.output)

    def test_real_screenshot_extensions_match_content(self) -> None:
        """Keep native captures labeled with the image format actually served."""
        screenshots = Path(__file__).resolve().parents[1] / "docs/screenshots"
        for path in screenshots.iterdir():
            if path.suffix not in {".jpg", ".png"}:
                continue
            with self.subTest(path=path.name):
                signature = b"\xff\xd8\xff" if path.suffix == ".jpg" else b"\x89PNG\r\n\x1a\n"
                self.assertTrue(path.read_bytes().startswith(signature))


if __name__ == "__main__":
    unittest.main()
