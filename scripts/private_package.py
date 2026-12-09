# SPDX-License-Identifier: GPL-3.0-only
"""Record reviewed build inputs, create private ZIPs, and verify their exact contents."""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import plistlib
import re
import stat
import struct
import subprocess
import sys
import tempfile
import zipfile
import zlib

REPOSITORY = Path(__file__).resolve().parents[1]
MATERIALS = (
    "LICENSE-FOLDMARK.txt", "BRAND-TERMS.txt", "TERMINI-TEST-PRIVATO.txt",
    "THIRD-PARTY-NOTICES.txt", "COMPONENTS.json", "Esempio.md",
    "NDA-TEST-PRIVATO-da-compilare.pdf", "NDA-TEST-PRIVATO-editabile.txt",
)
LEGAL = ("LICENSE-FOLDMARK.txt", "BRAND-TERMS.txt", "TERMINI-TEST-PRIVATO.txt", "THIRD-PARTY-NOTICES.txt")
APP_FILES = {
    "Contents/Info.plist", "Contents/MacOS/Foldmark",
    "Contents/Resources/iconfile.icns", "Contents/Resources/appicon.icns",
    "Contents/_CodeSignature/CodeResources",
    *("Contents/Resources/Legal/" + name for name in LEGAL),
}
REQUIRED_APP = APP_FILES - {"Contents/Resources/appicon.icns"}
GENERATED = {"README-TEST-PRIVATO.txt", "REPORT-TEST.md", "UPDATE-RECOVERY.txt"}
INSTALLATION_GUIDE = "INSTALLATION.txt"
INSTALLATION_SCHEMA = 4
MAX_FILE = 256 * 1024 * 1024
MAX_TOTAL = 512 * 1024 * 1024
EXECUTABLE = "Foldmark.app/Contents/MacOS/Foldmark"

TICKET = "Contents/CodeResources"
VERSION = r"v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(?:-(alpha|beta)\.([1-9][0-9]*))?"
STABLE_TERMS = "TERMINI-USO-PRIVATO.txt"
STABLE_TEXT = "ACCORDO-USO-PRIVATO-editabile.txt"
STABLE_PDF = "ACCORDO-USO-PRIVATO-da-compilare.pdf"
LEGACY_POLICY = {"signing": "adhoc-evaluation", "purpose": "evaluation"}
GPL_LICENSE = "GPL-3.0-only"
GPL_TEXT_SHA256 = "3972dc9744f6499f0f9b2dbf76696f2ae7ad8af9b23dde66d6af86c9dfb36986"
GPL_GUIDE = "SOURCE-INSTRUCTIONS.txt"
GPL_NOTICE_HEADER = "Foldmark third-party notices\n\nFoldmark original code: GPL-3.0-only. Third-party components retain their own licences.\n"
GPL_MATERIALS = ("LICENSE-FOLDMARK.txt", "BRAND-TERMS.txt", "THIRD-PARTY-NOTICES.txt", "COMPONENTS.json", "Esempio.md", GPL_GUIDE, "SOURCE-CODE.zip", "SOURCE-RECORD.json")
GPL_LEGAL = ("LICENSE-FOLDMARK.txt", "BRAND-TERMS.txt", "THIRD-PARTY-NOTICES.txt", GPL_GUIDE)


def distribution(identity: dict) -> dict:
    """Read explicit policy; old receipts retain only their original alpha contract."""
    policy = identity.get("distribution")
    if policy is None:
        require(bool(re.fullmatch(r"v[0-9]+\.[0-9]+\.[0-9]+-alpha\.[1-9][0-9]*", identity.get("version", ""))), "Legacy records are alpha-only")
        return dict(LEGACY_POLICY)
    require(isinstance(policy, dict), "Expected distribution policy")
    require(policy.get("signing") in ("adhoc-evaluation", "developer-id"), "Unknown signing policy")
    require(policy.get("purpose") in ("evaluation", "stable"), "Unknown use contract")
    expected_keys = {"signing", "purpose", "teamID"} if policy["signing"] == "developer-id" else {"signing", "purpose"}
    if "codeLicense" in policy:
        require(policy["codeLicense"] == GPL_LICENSE, "Unexpected code license")
        expected_keys.add("codeLicense")
    require(set(policy) == expected_keys, "Unexpected distribution policy fields")
    if policy["signing"] == "developer-id":
        require(isinstance(policy["teamID"], str) and bool(re.fullmatch(r"[A-Z0-9]{10}", policy["teamID"])), "Expected explicit ten-character Team ID")
    match = re.fullmatch(VERSION, identity.get("version", ""))
    require(match is not None, "Expected alpha, beta or stable version")
    channel = match.group(4)
    require((channel is None) == (policy["purpose"] == "stable"), "Stable versions require the stable-use contract; prereleases require evaluation")
    require(policy["purpose"] != "stable" or policy["signing"] == "developer-id", "Stable use requires Developer ID")
    require(channel != "alpha" or policy["signing"] == "adhoc-evaluation", "Alpha retains ad-hoc evaluation policy")
    return policy


def contract_names(policy: dict) -> tuple[tuple, tuple, str | None, str | None]:
    """Select stable-use versus evaluation inputs without granting any new rights."""
    if policy.get("codeLicense") == GPL_LICENSE:
        return GPL_MATERIALS, GPL_LEGAL, None, None
    if policy["purpose"] == "evaluation":
        return MATERIALS, LEGAL, "NDA-TEST-PRIVATO-editabile.txt", "NDA-TEST-PRIVATO-da-compilare.pdf"
    replacements = {"TERMINI-TEST-PRIVATO.txt": STABLE_TERMS, "NDA-TEST-PRIVATO-editabile.txt": STABLE_TEXT, "NDA-TEST-PRIVATO-da-compilare.pdf": STABLE_PDF}
    return tuple(replacements.get(n, n) for n in MATERIALS), tuple(replacements.get(n, n) for n in LEGAL), STABLE_TEXT, STABLE_PDF


def app_names(policy: dict) -> set[str]:
    """Keep a closed bundle layout, adding only the documented regular-file ticket."""
    _, legal, _, _ = contract_names(policy)
    names = APP_FILES - {"Contents/Resources/Legal/" + n for n in LEGAL}
    names |= {"Contents/Resources/Legal/" + n for n in legal}
    return names | ({TICKET} if policy["signing"] == "developer-id" else set())


def package_purpose(policy: dict, review: bool) -> str:
    """A REVIEW marker changes delivery status, never the signing or legal contract."""
    return "local-review-not-for-delivery" if review else "private-stable-preparation" if policy["purpose"] == "stable" else "private-evaluation-preparation"


def signature_label(policy: dict) -> str:
    """Describe the required policy without claiming a release or online assessment."""
    return "Developer ID; locally validated stapled ticket" if policy["signing"] == "developer-id" else "ad hoc (not Developer ID/notarized)"


def digest(data: bytes) -> str:
    """Identify immutable input/output bytes without storing local paths."""
    return hashlib.sha256(data).hexdigest()


def require(condition: bool, message: str) -> None:
    """Reject unsafe or inconsistent input even when Python runs with -O."""
    if not condition:
        raise ValueError(message)


def command(*args: str, cwd: Path = REPOSITORY) -> str:
    """Run a fixed local inspection tool; no shell, network or workflow calls."""
    return subprocess.check_output(args, cwd=cwd, text=True, stderr=subprocess.PIPE).strip()


def git_file(revision: str, name: str) -> bytes:
    """Read a tracked canonical file from the exact selected application revision."""
    return subprocess.check_output(["git", "show", revision + ":" + name], cwd=REPOSITORY)


def source_state() -> tuple[str, bool, str]:
    """Describe current packaging source including tracked and untracked file bytes."""
    revision = command("git", "rev-parse", "HEAD")
    dirty = bool(command("git", "status", "--porcelain", "--untracked-files=normal"))
    names = subprocess.check_output(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"], cwd=REPOSITORY).split(b"\0")
    entries = {}
    for raw in names:
        if raw:
            name = os.fsdecode(raw)
            p = REPOSITORY / name
            # Source symlinks are recorded as links, never followed into user data.
            entries[name] = digest(os.readlink(p).encode()) if p.is_symlink() else digest(p.read_bytes()) if p.is_file() else "missing"
    return revision, dirty, digest(json_bytes(entries))


def json_bytes(value: object) -> bytes:
    """Use stable UTF-8 JSON independent of clocks, input order and output paths."""
    return (json.dumps(value, sort_keys=True, ensure_ascii=False, indent=2) + "\n").encode()


def read_regular(path: Path) -> bytes:
    """Read only bounded, nonempty regular files; never follow the selected symlink."""
    mode = path.lstat()
    require(stat.S_ISREG(mode.st_mode) and 0 < mode.st_size <= MAX_FILE, "Expected bounded regular file: " + path.name)
    flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0)
    with os.fdopen(os.open(path, flags), "rb") as stream:
        opened = os.fstat(stream.fileno())
        require(stat.S_ISREG(opened.st_mode) and os.path.samestat(mode, opened), "Input changed while opening")
        data = stream.read(MAX_FILE + 1)
    require(0 < len(data) <= MAX_FILE, "Input grew beyond size bound")
    return data


def app_inputs(app: Path, policy: dict = LEGACY_POLICY) -> dict[str, bytes]:
    """Reject unexpected app resources, directories and symlinks before copying bytes."""
    require(app.is_dir() and not app.is_symlink(), "App must be a real directory")
    allowed = app_names(policy)
    files = {}
    directories = {str(parent) for name in allowed for parent in PurePosixPath(name).parents if str(parent) != "."}
    for path in app.rglob("*"):
        name = path.relative_to(app).as_posix()
        require(not path.is_symlink(), "App symlink rejected: " + name)
        if path.is_dir():
            require(name in directories, "Unexpected app directory: " + name)
        else:
            require(name in allowed, "Unexpected app file: " + name)
            files["Foldmark.app/" + name] = read_regular(path)
    require(allowed - {"Contents/Resources/appicon.icns"} <= {name.removeprefix("Foldmark.app/") for name in files}, "Incomplete app bundle")
    return files


def validate_identity(identity: dict, files: dict[str, bytes]) -> None:
    """Cross-check declared source/version, app plist, arm64 executable and legal bytes."""
    require(isinstance(identity, dict), "Expected build identity object")
    policy = distribution(identity)
    materials, legal, agreement_text, agreement_pdf = contract_names(policy)
    app_files = {"Foldmark.app/" + n for n in app_names(policy)}
    actual = set(files) - GENERATED - {INSTALLATION_GUIDE}
    require(actual <= set(materials) | app_files and set(materials) | (app_files - {"Foldmark.app/Contents/Resources/appicon.icns"}) <= actual, "Files do not match the selected use/signing contract")
    revision = identity.get("sourceRevision", "")
    require(bool(re.fullmatch(r"[0-9a-f]{40}", revision)), "Expected full application source SHA")
    require(command("git", "rev-parse", revision + "^{commit}") == revision, "Unknown application commit")
    version = identity.get("version", "")
    build = identity.get("build")
    require(bool(re.fullmatch(VERSION, version)), "Expected alpha, beta or stable version")
    require(type(build) is int and build > 0, "Expected positive build number")
    source = git_file(revision, "internal/desktop/version.go").decode()
    require('const Version = "' + version + '"' in source and 'const BuildNumber = "' + str(build) + '"' in source, "Source/version/build mismatch")
    require(identity.get("sourceTree") == "clean", "Application build must have clean-source evidence")
    plist_data = files["Foldmark.app/Contents/Info.plist"]
    info = plistlib.loads(plist_data, fmt=plistlib.FMT_BINARY if plist_data.startswith(b"bplist") else plistlib.FMT_XML)
    require(info.get("CFBundleIdentifier") == "io.github.olelbis.foldmark" and info.get("CFBundleExecutable") == "Foldmark", "Unexpected bundle identity")
    require(info.get("CFBundleVersion") == str(build) and info.get("CFBundleShortVersionString") == version[1:].split("-")[0], "Bundle/version/build mismatch")
    binary = files[EXECUTABLE]
    require(len(binary) >= 8 and struct.unpack("<II", binary[:8]) == (0xFEEDFACF, 0x0100000C), "Expected thin arm64 Mach-O")
    require(digest(binary) == identity.get("executableSHA256"), "Executable does not match build record")
    require(revision[:12].encode() in binary and (revision[:12] + "-dirty").encode() not in binary, "Missing clean embedded source marker")
    require(version.encode() in binary and b"/Users/" not in binary and b"sourcesContent" not in binary, "Unexpected version, local-user path or embedded source map")
    for name in legal:
        require(files[name] == files["Foldmark.app/Contents/Resources/Legal/" + name], "Inner/outer legal mismatch: " + name)
    require(gpl_source(revision) == (policy.get("codeLicense") == GPL_LICENSE), "Source license/contract mismatch")
    canonical = [("LICENSE-FOLDMARK.txt", "LICENSE"), ("BRAND-TERMS.txt", "assets/brand/TERMS.md")]
    canonical.append((GPL_GUIDE, "docs/GPL_DISTRIBUTION.md") if policy.get("codeLicense") == GPL_LICENSE else (legal[2], "docs/PRIVATE_STABLE_TERMS.md" if policy["purpose"] == "stable" else "docs/PRIVATE_TEST_TERMS.md"))
    for name, source_name in canonical:
        require(files[name] == git_file(revision, source_name), "Canonical legal mismatch: " + name)
    if agreement_text is not None:
        nda = files[agreement_text].decode("utf-8")
        require(version in nda and revision in nda and ("build " + str(build)) in nda, "Agreement text identifies another build")
        require(files[agreement_pdf].startswith(b"%PDF-"), "Expected reviewed agreement PDF")
    components = json.loads(files["COMPONENTS.json"])
    require(isinstance(components, list) and components, "Empty component inventory")
    notices = files["THIRD-PARTY-NOTICES.txt"].decode("utf-8")
    for entry in components:
        require(isinstance(entry, dict) and all(isinstance(entry.get(k), str) and entry[k] for k in ("name", "version", "scope")) and entry.get("noticeFiles"), "Incomplete component notice record")
        require(entry["name"] in notices and entry["version"] in notices, "Inventory/notice mismatch")
    if policy.get("codeLicense") == GPL_LICENSE:
        require(notices.startswith(GPL_NOTICE_HEADER), "GPL notice preamble mismatch")
        validate_corresponding_source(revision, files, components)



def gpl_source(revision: str) -> bool:
    """Select the source-bound GPL contract; old proprietary artifacts keep theirs."""
    text = git_file(revision, "LICENSE")
    selected = text.lstrip().startswith(b"GNU GENERAL PUBLIC LICENSE") and b"Version 3, 29 June 2007" in text
    if selected:
        require(digest(text) == GPL_TEXT_SHA256 and git_file(revision, "LICENSES/GPL-3.0-only.txt") == text, "GPL text must be canonical and unchanged")
    return selected


def project_sources(revision: str) -> list[str]:
    """List only committed source-tree paths, never the working tree or Git history."""
    data = subprocess.check_output(["git", "ls-tree", "-r", "--name-only", "-z", revision], cwd=REPOSITORY)
    return [os.fsdecode(name) for name in data.split(b"\0") if name]


def validate_corresponding_source(revision: str, files: dict[str, bytes], components: list[dict]) -> None:
    """Bind included source to every tracked input and reviewed upstream source group.

    This checks provenance and archive boundaries, not legal completeness or a
    reproducible compilation. Reviewers must check preferred upstream source and
    rebuild instructions before any binary handoff; hashes are not attestation.
    """
    receipt = json.loads(files["SOURCE-RECORD.json"])
    require(isinstance(receipt, dict) and type(receipt.get("schemaVersion")) is int and receipt.get("schemaVersion") == 1 and receipt.get("codeLicense") == GPL_LICENSE and receipt.get("sourceRevision") == revision, "Source receipt identity mismatch")
    require(set(receipt) == {"schemaVersion", "codeLicense", "sourceRevision", "archiveSHA256", "dependencySources"}, "Unexpected source receipt fields")
    require(receipt.get("archiveSHA256") == digest(files["SOURCE-CODE.zip"]), "Source archive checksum mismatch")
    sources = {}
    with zipfile.ZipFile(io.BytesIO(files["SOURCE-CODE.zip"])) as archive:
        entries = archive.infolist()
        require(len(entries) <= 100000 and sum(e.file_size for e in entries) <= MAX_TOTAL, "Source archive exceeds bounds")
        require(len(entries) == len({e.filename.rstrip("/").casefold() for e in entries}), "Duplicate source member")
        for entry in entries:
            name = entry.filename.rstrip("/")
            parts = name.split("/")
            mode = entry.external_attr >> 16
            require(parts[0] in ("project", "third-party") and all(part not in ("", ".", "..", ".git", ".env") for part in parts) and "\\" not in name, "Unsafe source path")
            require(not entry.flag_bits & 1 and 0 <= entry.file_size <= MAX_FILE, "Unsafe source member")
            if entry.is_dir():
                require(stat.S_ISDIR(mode) and stat.S_IMODE(mode) in (0o700, 0o755), "Unsafe source directory")
                continue
            require(stat.S_ISREG(mode) and stat.S_IMODE(mode) in (0o644, 0o755), "Unsafe source mode")
            sources[name] = archive.read(entry)
    owned = project_sources(revision)
    require(owned and {name.removeprefix("project/") for name in sources if name.startswith("project/")} == set(owned), "Source tree file set mismatch")
    for name in owned:
        require(sources["project/" + name] == git_file(revision, name), "Source tree bytes mismatch: " + name)
    records = receipt.get("dependencySources")
    require(isinstance(records, list) and all(isinstance(item, dict) and set(item) == {"name", "version", "prefix"} and all(isinstance(item[key], str) for key in item) for item in records), "Missing or invalid dependency sources")
    require(len(records) == len(components) and {(item.get("name"), item.get("version")) for item in records} == {(item["name"], item["version"]) for item in components}, "Dependency source inventory mismatch")
    prefixes = []
    for item in records:
        prefix = item.get("prefix", "")
        require(isinstance(prefix, str) and prefix.startswith("third-party/") and prefix.endswith("/") and len(prefix.split("/")) >= 3 and ".." not in prefix.split("/"), "Invalid dependency source prefix")
        require(all(not prefix.startswith(other) and not other.startswith(prefix) for other in prefixes), "Overlapping dependency source prefixes")
        prefixes.append(prefix)
        content = {name: data for name, data in sources.items() if name.startswith(prefix)}
        require(content and any(data and Path(name).suffix in (".go", ".c", ".h", ".js", ".ts", ".mjs", ".s", ".S", ".cc", ".cpp") for name, data in content.items()), "Missing preferred dependency source")
        require(any(Path(name).name.upper().startswith(("LICENSE", "LICENCE", "COPYING", "NOTICE")) and data for name, data in content.items()), "Missing dependency source notices")
    require(all(name.startswith("project/") or any(name.startswith(prefix) for prefix in prefixes) for name in sources), "Unreviewed source payload")
    require(bool(sources.get("project/docs/GPL_DISTRIBUTION.md")), "Missing source build instructions")


def input_files(app: Path, materials: Path, policy: dict = LEGACY_POLICY) -> dict[str, bytes]:
    """Copy only selected reviewed material names; unrelated inputs are never staged."""
    require(materials.is_dir() and not materials.is_symlink(), "Materials must be a real directory")
    files = app_inputs(app, policy)
    names, _, _, _ = contract_names(policy)
    files.update({name: read_regular(materials / name) for name in names})
    require(sum(map(len, files.values())) <= MAX_TOTAL, "Package inputs exceed size bound")
    return files


def offline_inspect(*args: str) -> subprocess.CompletedProcess:
    """Inspect signed bytes in a network-denied subprocess; never sign, staple or submit."""
    return subprocess.run(["/usr/bin/sandbox-exec", "-p", "(version 1)(allow default)(deny network*)", *args], check=True, capture_output=True)


def native_checks(app: Path, policy: dict = LEGACY_POLICY) -> None:
    """Verify signature and trimpath without launching the app or changing its signature."""
    require(sys.platform == "darwin", "Native package preparation requires macOS")
    if policy["signing"] == "adhoc-evaluation":
        command("codesign", "--verify", "--deep", "--strict", str(app))
        signature = subprocess.run(["codesign", "-d", "--verbose=2", str(app)], check=True, text=True, capture_output=True)
        require("Signature=adhoc" in signature.stderr, "Expected ad-hoc private signature")
    else:
        team = policy["teamID"]
        requirement = 'anchor apple generic and certificate leaf[field.1.2.840.113635.100.6.1.13] exists and certificate leaf[subject.OU] = "' + team + '"'
        offline_inspect("/usr/bin/codesign", "--verify", "--deep", "--strict", "-R", requirement, str(app))
        details = offline_inspect("/usr/bin/codesign", "-d", "--verbose=4", str(app)).stderr.decode()
        flags = re.search(r"flags=0x([0-9a-fA-F]+)", details)
        require("Signature=adhoc" not in details and ("TeamIdentifier=" + team) in details.splitlines(), "Unexpected Developer ID team/signature")
        require(flags is not None and int(flags.group(1), 16) & 0x10000 and re.search(r"^Timestamp=.+", details, re.M), "Expected hardened runtime and secure timestamp")
        entitlements = offline_inspect("/usr/bin/codesign", "-d", "--entitlements", ":-", str(app)).stdout
        values = plistlib.loads(entitlements) if entitlements.strip() else {}
        require(isinstance(values, dict) and not values.get("com.apple.security.get-task-allow"), "Debug entitlement is not permitted")
        read_regular(app / TICKET)
        offline_inspect("/usr/bin/xcrun", "stapler", "validate", str(app))
    info = command("go", "version", "-m", str(app / "Contents/MacOS/Foldmark"))
    require("-trimpath=true" in info and "GOARCH=arm64" in info and "GOOS=darwin" in info, "Expected private arm64 trimpath build")


def record_build(app: Path, materials: Path, output: Path, signing: str = "adhoc-evaluation", team_id: str | None = None, purpose: str = "evaluation") -> None:
    """Bind reviewed inputs to a clean local source/build; create a new receipt only."""
    revision, dirty, tree = source_state()
    require(not output.resolve().is_relative_to(REPOSITORY.resolve()), "Record output must be outside the repository")
    require(not dirty, "Build recording requires a clean source checkout")
    source = git_file(revision, "internal/desktop/version.go").decode()
    version = re.search(r'const Version = "([^"]+)"', source).group(1)
    build = int(re.search(r'const BuildNumber = "([^"]+)"', source).group(1))
    policy = {"signing": signing, "purpose": purpose}
    if gpl_source(revision):
        policy["codeLicense"] = GPL_LICENSE
    if team_id is not None:
        policy["teamID"] = team_id
    distribution({"version": version, "distribution": policy})
    files = input_files(app, materials, policy)
    identity = {"version": version, "build": build, "sourceRevision": revision, "sourceTree": "clean", "executableSHA256": digest(files[EXECUTABLE]), "files": {name: digest(data) for name, data in files.items()}}
    identity["distribution"] = policy
    validate_identity(identity, files)
    native_checks(app, policy)
    require(files == input_files(app, materials, policy), "Inputs changed during native inspection")
    require(source_state() == (revision, dirty, tree), "Source changed during recording")
    with output.open("xb") as stream:
        stream.write(json_bytes(identity))


def archive_bytes(path: Path) -> tuple[dict, dict[str, bytes], str]:
    """Read an exact bounded allowlisted archive without extracting any paths."""
    with zipfile.ZipFile(path) as archive:
        entries = archive.infolist()
        names = [entry.filename for entry in entries]
        require(len(names) == len(set(name.casefold() for name in names)), "Duplicate/case-colliding archive members")
        require(sum(entry.file_size for entry in entries) <= MAX_TOTAL, "Archive exceeds size bound")
        require(all(0 < e.file_size <= MAX_FILE and not e.flag_bits & 1 for e in entries), "Empty, encrypted or oversized archive member")
        prefixes = {name.split("/")[0] for name in names}
        require(len(prefixes) == 1, "Expected one package root")
        prefix = prefixes.pop()
        require(bool(re.fullmatch(r"(?:REVIEW-)?Foldmark-[0-9]+\.[0-9]+\.[0-9]+(?:-(?:alpha|beta)\.[1-9][0-9]*)?-build[1-9][0-9]*-arm64", prefix)), "Unexpected archive root")
        files = {}
        for entry in entries:
            relative = entry.filename.removeprefix(prefix + "/")
            require(entry.filename == prefix + "/" + relative and relative in {*MATERIALS, *GPL_MATERIALS, STABLE_TERMS, STABLE_TEXT, STABLE_PDF, *GENERATED, INSTALLATION_GUIDE, "MANIFEST.json", *("Foldmark.app/" + n for n in app_names({"purpose": "stable", "signing": "developer-id", "codeLicense": GPL_LICENSE}) | app_names({"purpose": "stable", "signing": "developer-id"}) | APP_FILES)}, "Unexpected archive path: " + entry.filename)
            expected_mode = 0o755 if relative == EXECUTABLE else 0o644
            require(entry.external_attr >> 16 == stat.S_IFREG | expected_mode, "Unsafe archive mode")
            files[relative] = archive.read(entry)
    require("MANIFEST.json" in files, "Missing manifest")
    manifest = json.loads(files.pop("MANIFEST.json"))
    require(isinstance(manifest, dict), "Expected manifest object")
    return manifest, files, prefix


def verify_archive(path: Path, expected_sha256: str | None = None, expected_team_id: str | None = None) -> dict:
    """Check archive identity, complete file hashes, canonical guide and delivery marker."""
    if expected_sha256 is not None:
        require(digest(path.read_bytes()) == expected_sha256, "ZIP checksum mismatch")
    manifest, files, prefix = archive_bytes(path)
    schema = manifest.get("schemaVersion")
    require(type(schema) is int and schema in (1, 2, 3, INSTALLATION_SCHEMA) and manifest.get("files") == {name: digest(data) for name, data in files.items()}, "Manifest/files mismatch")
    require((schema >= 2) == ("distribution" in manifest), "Schema/distribution mismatch")
    policy = distribution(manifest)
    require((schema >= 3) == (policy.get("codeLicense") == GPL_LICENSE), "Schema/license mismatch")
    require(GENERATED <= files.keys(), "Missing required package instructions/report")
    require((INSTALLATION_GUIDE in files) == (schema == INSTALLATION_SCHEMA), "Unexpected or missing installation guide for archive schema")
    require(manifest.get("signature") == signature_label(policy), "Signature label/policy mismatch")
    require(files["UPDATE-RECOVERY.txt"] == (REPOSITORY / "docs/private-package/UPDATE-RECOVERY.txt").read_bytes(), "Stale update/recovery guide")
    require(b"UPDATE-RECOVERY.txt" in files["README-TEST-PRIVATO.txt"], "Missing reader guide pointer")
    require(manifest.get("purpose") in ("private-evaluation-preparation", "private-stable-preparation", "local-review-not-for-delivery"), "Unknown package purpose")
    provenance = manifest.get("packagingSource", {})
    require(bool(re.fullmatch(r"[0-9a-f]{40}", provenance.get("revision", ""))) and type(provenance.get("dirty")) is bool and bool(re.fullmatch(r"[0-9a-f]{64}", provenance.get("treeSHA256", ""))), "Invalid packaging source record")
    review = manifest["purpose"] == "local-review-not-for-delivery"
    require(review or (not provenance["dirty"] and provenance["revision"] == manifest["sourceRevision"]), "Delivery provenance is not clean and current")
    require(manifest.get("product") == "Foldmark" and manifest.get("architecture") == "arm64", "Unexpected package product/architecture")
    require(prefix == package_name(manifest, review), "Package root/manifest mismatch")
    require((b"NOT FOR DELIVERY" in files["README-TEST-PRIVATO.txt"]) == review, "Review marker mismatch")
    require(manifest["purpose"] == package_purpose(policy, review), "Purpose/contract mismatch")
    validate_identity(manifest, files)
    if schema >= 2:
        require(all(files[name] == data for name, data in generated_files(manifest, policy, review, schema).items()), "Instructions do not match selected policy/source")
    require(manifest.get("componentNoticeGroups") == len(json.loads(files["COMPONENTS.json"])), "Notice group count mismatch")
    if policy["signing"] == "developer-id":
        require(expected_team_id == policy["teamID"], "Supply the independently expected Team ID")
        # Reconstruct only already validated regular files in a private temporary
        # directory. Inspect actual extracted bytes, never a manifest trust claim.
        with tempfile.TemporaryDirectory(prefix="foldmark-verify-") as scratch:
            app = Path(scratch) / "Foldmark.app"
            for name, data in files.items():
                if name.startswith("Foldmark.app/"):
                    target = Path(scratch) / name
                    target.parent.mkdir(parents=True, exist_ok=True)
                    target.write_bytes(data)
                    target.chmod(0o755 if name == EXECUTABLE else 0o644)
            native_checks(app, policy)
    else:
        require(expected_team_id is None, "Ad-hoc policy has no expected Team ID")
    return manifest


def package_name(identity: dict, review: bool) -> str:
    """Make artifact identity explicit; review files cannot masquerade as delivery ZIPs."""
    return ("REVIEW-" if review else "") + "Foldmark-" + identity["version"].removeprefix("v") + "-build" + str(identity["build"]) + "-arm64"


def installation_guide(label: str, zip_name: str, policy: dict, review: bool) -> bytes:
    """Describe installation of this archive using its exact identity and signing policy."""
    review_note = "NOT FOR DELIVERY — LOCAL REVIEW ONLY\n\n" if review else ""
    guide = f"""{review_note}FOLDMARK INSTALLATION
{label}
Signing policy: {policy["signing"]}
Package purpose: {policy["purpose"]}
Reference platform: Apple Silicon / macOS 26.7.3.

Keep the original ZIP, its manifest and the matching source companion.
From the download directory, verify the original ZIP before extraction:
  shasum -a 256 -c {zip_name}.sha256
Get that checksum file from the same trusted distribution as this ZIP.
Extract into a new folder. Read UPDATE-RECOVERY.txt before replacing an app.

"""
    if policy["signing"] == "adhoc-evaluation":
        guide += """This build has an ad-hoc signature. It has no Developer ID or notarization.
If this build's release instructions call for recipient-local signing, sign a
separate extracted copy and verify it:
  codesign --force --sign - --timestamp=none "/path/to/local-copy/Foldmark.app"
  codesign --verify --deep --strict "/path/to/local-copy/Foldmark.app"
Local signing changes bytes and does not establish publisher trust or guarantee
that macOS opens the app. Use the per-app macOS opening flow only if offered
after verifying provenance.
"""
    else:
        guide += f"""Use the supplied Developer ID application with its attached notarization ticket.
Verify the publisher against the separately trusted release details and confirm
that its Team ID is {policy["teamID"]}. Keep the original signature. Open through
the ordinary macOS flow and report any unexpected trust warning.
"""
    guide += """
For updates, save and quit Foldmark, back up your documents, assets and user
state, and replace only the app. Check About against the identity above and try
open, edit, save and reopen on a disposable copy. Keep the previous app and
follow UPDATE-RECOVERY.txt for rollback. Stop on unexpected security warnings.
Keep Gatekeeper and quarantine protections enabled.
"""
    return guide.encode()


def generated_files(identity: dict, policy: dict, review: bool, schema: int) -> dict[str, bytes]:
    """Bind new-schema recipient instructions to the exact policy and source label."""
    signing, purpose = policy["signing"], policy["purpose"]
    generated = {}
    guide = (REPOSITORY / "docs/private-package/UPDATE-RECOVERY.txt").read_bytes()
    template = "PACKAGE-STABLE-README.txt" if purpose == "stable" else "PACKAGE-DEVELOPER-ID-README.txt" if signing == "developer-id" else "PACKAGE-README.txt"
    if policy.get("codeLicense") == GPL_LICENSE:
        template = "PACKAGE-GPL-README.txt"
    readme = (REPOSITORY / "docs/private-package" / template).read_text()
    report_template = "PACKAGE-STABLE-REPORT.txt" if purpose == "stable" else "PACKAGE-REPORT.txt"
    report_title = "Private test report"
    if policy.get("codeLicense") == GPL_LICENSE:
        readme = "Signature policy: " + signature_label(policy) + "\n\n" + readme
        if purpose == "stable":
            report_template = "PACKAGE-GPL-STABLE-REPORT.txt"
            report_title = "Foldmark stable release feedback"
    label = identity["version"] + " / build " + str(identity["build"]) + " / source " + identity["sourceRevision"]
    if schema == INSTALLATION_SCHEMA:
        # Keep the original template intact for verification of published schema 3 archives.
        readme = readme.split("\nRECIPIENT-LOCAL SIGNING -", 1)[0].rstrip()
        readme += "\n\nRead INSTALLATION.txt in this ZIP for this build's installation instructions.\n"
        generated[INSTALLATION_GUIDE] = installation_guide(label, package_name(identity, review) + ".zip", policy, review)
    generated["README-TEST-PRIVATO.txt"] = (("NOT FOR DELIVERY — LOCAL REVIEW ONLY\n" if review else "") + label + "\n\n" + readme).encode()
    report = (REPOSITORY / "docs/private-package" / report_template).read_text()
    generated["REPORT-TEST.md"] = (f"# {report_title}\n\nBuild: {label}\n\n" + report).encode()
    generated["UPDATE-RECOVERY.txt"] = guide
    return generated


def create_package(app: Path, materials: Path, record: Path, output: Path, review: bool = False, signing: str = "adhoc-evaluation", team_id: str | None = None, purpose: str = "evaluation") -> Path:
    """Stage a new private archive atomically within a new private output directory."""
    revision, dirty, tree = source_state()
    require(review or not dirty, "Dirty packaging source requires --review")
    require(not output.exists() and not output.is_symlink(), "Output must not exist")
    destination = output.resolve()
    require(all(not destination.is_relative_to(p.resolve()) for p in (REPOSITORY, app, materials)), "Output must be separate from repository and inputs")
    identity = json.loads(read_regular(record))
    require(isinstance(identity, dict), "Expected reviewed build record")
    requested = {"signing": signing, "purpose": purpose}
    if gpl_source(identity.get("sourceRevision", "")):
        requested["codeLicense"] = GPL_LICENSE
    if team_id is not None:
        requested["teamID"] = team_id
    require(distribution(identity) == requested, "Requested policy differs from reviewed record")
    files = input_files(app, materials, requested)
    require(isinstance(identity, dict) and isinstance(identity.get("files"), dict), "Expected reviewed build record")
    require(identity["files"] == {name: digest(data) for name, data in files.items()}, "Input differs from reviewed build record")
    validate_identity(identity, files)
    require(review or identity["sourceRevision"] == revision, "Delivery preparation requires the current clean source/build")
    native_checks(app, requested)
    require(files == input_files(app, materials, requested), "Inputs changed during native inspection")
    name = package_name(identity, review)
    schema = INSTALLATION_SCHEMA if requested.get("codeLicense") == GPL_LICENSE else 2 if "distribution" in identity else 1
    files.update(generated_files(identity, requested, review, schema))
    manifest = {key: identity[key] for key in ("version", "build", "sourceRevision", "sourceTree", "executableSHA256")}
    manifest.update(
        schemaVersion=schema,
        product="Foldmark",
        architecture="arm64",
        evaluationBaseline="macOS 26.7.3 / Apple Silicon",
        signature=signature_label(requested),
        purpose=package_purpose(requested, review),
        packagingSource={"revision": revision, "dirty": dirty, "treeSHA256": tree},
        packagingTool={"python": ".".join(map(str, sys.version_info[:3])), "zlib": zlib.ZLIB_RUNTIME_VERSION},
        componentNoticeGroups=len(json.loads(files["COMPONENTS.json"])),
        files={name: digest(data) for name, data in files.items()},
    )
    if "distribution" in identity:
        manifest["distribution"] = requested
    files["MANIFEST.json"] = json_bytes(manifest)
    require(source_state() == (revision, dirty, tree), "Packaging source changed during preparation")
    output.mkdir(mode=0o700)
    try:
        with tempfile.TemporaryDirectory(prefix=".foldmark-staging-", dir=output.parent) as scratch:
            ready = Path(scratch) / "ready"
            ready.mkdir(mode=0o700)
            temporary = ready / "package.zip"
            with zipfile.ZipFile(temporary, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
                for relative, data in sorted(files.items()):
                    entry = zipfile.ZipInfo(name + "/" + relative, date_time=(1980, 1, 1, 0, 0, 0))
                    entry.create_system = 3
                    entry.external_attr = (stat.S_IFREG | (0o755 if relative == EXECUTABLE else 0o644)) << 16
                    entry.compress_type = zipfile.ZIP_DEFLATED
                    archive.writestr(entry, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
            verify_archive(temporary, expected_team_id=team_id)
            result_name = name + ".zip"
            temporary.rename(ready / result_name)
            with (ready / (result_name + ".sha256")).open("x") as stream:
                stream.write(digest((ready / result_name).read_bytes()) + "  " + result_name + "\n")
            # Atomically replace only the empty directory reserved by this invocation.
            # A concurrent writer makes rename fail; their files are never removed.
            ready.rename(output)
        return output / result_name
    except Exception:
        # Never remove user inputs or an existing output; only an empty new directory.
        if not any(output.iterdir()):
            output.rmdir()
        raise


def main() -> None:
    """Expose explicit local-only record/create/verify actions; never publish or sign."""
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    for name in ("record", "create"):
        sub = commands.add_parser(name)
        sub.add_argument("--app", type=Path, required=True)
        sub.add_argument("--materials", type=Path, required=True)
        sub.add_argument("--output", type=Path, required=True)
        sub.add_argument("--signing-policy", choices=("adhoc-evaluation", "developer-id"), default="adhoc-evaluation")
        sub.add_argument("--expected-team-id")
        sub.add_argument("--package-purpose", choices=("evaluation", "stable"), default="evaluation")
        if name == "create":
            sub.add_argument("--record", type=Path, required=True)
            sub.add_argument("--review", action="store_true")
    verify = commands.add_parser("verify")
    verify.add_argument("archive", type=Path)
    verify.add_argument("--sha256", required=True)
    verify.add_argument("--expected-team-id")
    args = parser.parse_args()
    try:
        if args.action == "record":
            record_build(args.app, args.materials, args.output, args.signing_policy, args.expected_team_id, args.package_purpose)
            print("Recorded reviewed build inputs; this does not authorize delivery")
        elif args.action == "create":
            print(create_package(args.app, args.materials, args.record, args.output, args.review, args.signing_policy, args.expected_team_id, args.package_purpose))
        else:
            manifest = verify_archive(args.archive, args.sha256, args.expected_team_id)
            print("Verified " + manifest["purpose"] + "; no delivery authorization implied")
    except (ValueError, OSError, KeyError, TypeError, zipfile.BadZipFile, plistlib.InvalidFileException, subprocess.CalledProcessError) as error:
        parser.exit(1, "Package refused: " + str(error) + "\n")


if __name__ == "__main__":
    main()
