# SPDX-License-Identifier: GPL-3.0-only
"""Stage only public website assets and validate the static Pages artifact."""

from __future__ import annotations

import argparse
from functools import partial
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import threading
from urllib.parse import unquote, urlsplit
from urllib.request import urlopen


class PageReferences(HTMLParser):
    """Collect static references and anchors without executing document content."""

    def __init__(self) -> None:
        """Initialize references, anchors, and validation failures for one page."""
        super().__init__()
        self.references: list[str] = []
        self.anchors: set[str] = set()
        self.errors: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        """Record links and reject scripts or images without accessible alternatives."""
        attributes = dict(attrs)
        if attributes.get("id"):
            self.anchors.add(str(attributes["id"]))
        for key in ("href", "src"):
            if attributes.get(key):
                self.references.append(str(attributes[key]))
        if tag == "script":
            self.errors.append("The public site must not include executable scripts")
        if tag == "img" and "alt" not in attributes:
            self.errors.append("An image is missing its alt attribute")


def stage_site(repository: Path, output: Path) -> None:
    """Copy an explicit public-file allowlist into a new, empty output directory."""
    repository = repository.resolve()
    output = output.resolve()
    if output == repository or output == repository / "site":
        raise ValueError("Output must be separate from source directories")
    if output.exists() and any(output.iterdir()):
        raise ValueError("Output must be empty; refusing to overwrite existing files")
    # Never deploy the repository root: it contains private planning documents.
    sources = {
        "site/index.html": "index.html",
        "site/.nojekyll": ".nojekyll",
        "site/styles.css": "styles.css",
        "LICENSE": "LICENSE.txt",
        "assets/brand/TERMS.md": "BRAND-TERMS.txt",
        "assets/brand/mascot.png": "assets/mascot.png",
        "assets/brand/app-icon.png": "assets/app-icon.png",
        "docs/screenshots/m4-file-menu-native-2026-11-26.jpg": "assets/m4-file-menu-native-2026-11-26.jpg",
        "docs/screenshots/m3-current-main-markdown-2026-11-11.jpg": "assets/m3-current-main-markdown-2026-11-11.jpg",
        "docs/screenshots/m3-current-main-images-2026-11-11.jpg": "assets/m3-current-main-images-2026-11-11.jpg",
    }
    for source_name, destination_name in sources.items():
        source = repository / source_name
        if source.is_symlink() or not source.resolve().is_relative_to(repository):
            raise ValueError(f"Public source must stay inside the repository: {source_name}")
        if not source.is_file():
            raise ValueError(f"Missing public source: {source_name}")
        destination = output / destination_name
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, destination)


def validate_site(output: Path) -> None:
    """Check local paths, anchors, and the site's script-free publishing contract."""
    output = output.resolve()
    page = output / "index.html"
    if not page.is_file():
        raise ValueError("Missing index.html")
    parser = PageReferences()
    parser.feed(page.read_text(encoding="utf-8"))
    errors = list(parser.errors)
    for reference in parser.references:
        link = urlsplit(reference)
        if link.scheme or link.netloc:
            if link.scheme != "https":
                errors.append(f"Unsupported link scheme: {reference}")
            continue
        path = unquote(link.path)
        target = (output / path).resolve() if path else page
        if path.startswith("/") or not target.is_relative_to(output):
            errors.append(f"Reference escapes the Pages artifact: {reference}")
        elif not target.is_file():
            errors.append(f"Missing local asset: {reference}")
        elif not path and link.fragment and link.fragment not in parser.anchors:
            errors.append(f"Missing page anchor: {reference}")
    if errors:
        raise ValueError("\n".join(errors))


class QuietHandler(SimpleHTTPRequestHandler):
    """Serve the staged artifact during smoke checks without routine request logs."""

    def log_message(self, format: str, *args: object) -> None:
        """Keep expected successful smoke requests out of command output."""
        return


def smoke_site(output: Path) -> None:
    """Serve the real artifact over loopback and verify its page and asset responses."""
    handler = partial(QuietHandler, directory=str(output.resolve()))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            for route, expected_type in (
                ("/", "text/html"),
                ("/styles.css", "text/css"),
                ("/LICENSE.txt", "text/plain"),
                ("/BRAND-TERMS.txt", "text/plain"),
                ("/assets/mascot.png", "image/png"),
                ("/assets/app-icon.png", "image/png"),
                ("/assets/m4-file-menu-native-2026-11-26.jpg", "image/jpeg"),
                ("/assets/m3-current-main-markdown-2026-11-11.jpg", "image/jpeg"),
                ("/assets/m3-current-main-images-2026-11-11.jpg", "image/jpeg"),
            ):
                url = f"http://127.0.0.1:{server.server_port}{route}"
                with urlopen(url, timeout=5) as response:
                    if response.status != 200 or response.headers.get_content_type() != expected_type:
                        raise ValueError(f"Unexpected smoke response for {route}")
                    if not response.read():
                        raise ValueError(f"Empty response for {route}")
        finally:
            server.shutdown()
            worker.join(timeout=5)


def main() -> None:
    """Build and check a fresh artifact; optionally run its local HTTP smoke test."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--smoke", action="store_true")
    arguments = parser.parse_args()
    repository = Path(__file__).resolve().parent.parent
    stage_site(repository, arguments.output)
    validate_site(arguments.output)
    if arguments.smoke:
        smoke_site(arguments.output)
    print("PASS: allowlisted site artifact, local references, and requested smoke checks")


if __name__ == "__main__":
    main()
