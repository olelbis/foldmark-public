# SPDX-License-Identifier: GPL-3.0-only
"""Rebuild Foldmark from a fresh extraction of its corresponding-source ZIP."""

import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess


def require(condition: bool, message: str) -> None:
    """Stop the reconstruction when an input does not match the recipe."""
    if not condition:
        raise ValueError(message)


def source_revision(root: Path, explicit: str | None) -> str:
    """Select the source revision from the companion receipt or an explicit argument."""
    if explicit is None:
        receipt = next((p for p in (root / "SOURCE-RECORD.json", root.parent / "SOURCE-RECORD.json") if p.is_file()), None)
        require(receipt is not None, "Keep SOURCE-RECORD.json beside the extraction or pass its full sourceRevision")
        record = json.loads(receipt.read_text())
        require(record.get("schemaVersion") == 1 and record.get("codeLicense") == "GPL-3.0-only", "Unexpected source receipt identity")
        explicit = record.get("sourceRevision")
    require(isinstance(explicit, str) and re.fullmatch(r"[0-9a-f]{40}", explicit) is not None, "Expected full sourceRevision")
    return explicit


def rebuild(root: Path, output: Path, revision: str) -> None:
    """Use included frontend/runtime sources and stamp the selected revision."""
    project, third_party = root / "project", root / "third-party"
    require(project.is_dir() and third_party.is_dir(), "Expected project/ and third-party/ in the extraction")
    require(not output.exists() and not output.is_symlink(), "Choose a new executable output path")
    env = dict(os.environ, GOWORK="off", GOTOOLCHAIN="auto", GOFLAGS="",
               FOLDMARK_PRIVATE_PACKAGE="1", CGO_CFLAGS="-mmacosx-version-min=26.7.1",
               CGO_LDFLAGS="-mmacosx-version-min=26.7.1 -framework UniformTypeIdentifiers")

    def run(args: list[str], *, capture: bool = False) -> str:
        """Run the selected tool against the extracted project."""
        print("RUN", args, flush=True)
        result = subprocess.run(args, cwd=project, env=env, check=True, text=True, capture_output=capture)
        return result.stdout.strip() if capture else ""

    require(run(["go", "env", "GOVERSION"], capture=True) == "go1.27.4", "Expected Go 1.27.4")
    goroot = run(["go", "env", "GOROOT"], capture=True)
    env["PATH"] = str(Path(goroot) / "bin") + os.pathsep + env["PATH"]
    env["GOTOOLCHAIN"] = "local"
    require(run(["node", "--version"], capture=True) == "v24.19.0", "Expected Node 24.19.0")
    require(run(["pnpm", "--version"], capture=True) == "11.25.0", "Expected pnpm 11.25.0")

    # Use the extracted module, not the historical path or an ambient go.work.
    module = run(["go", "list", "-m", "-mod=readonly"], capture=True)
    require(re.fullmatch(r"[A-Za-z0-9._/-]+", module) is not None, "Expected one Go module path")
    linker = f"-X {module}/internal/desktop.buildRevision={revision[:12]}"

    run(["pnpm", "--dir", "frontend", "install", "--frozen-lockfile", "--ignore-scripts"])
    modules = project / "frontend/node_modules"
    for group in sorted(third_party.glob("*-frontend")):
        record = json.loads((group / "SOURCE-PROVENANCE.json").read_text())
        if record["name"] == "Vite emitted helper":
            continue
        package = record["package"]
        candidates = {
            p.resolve().parent for p in (modules / ".pnpm").glob(f"*/node_modules/{package}/package.json")
            if json.loads(p.read_text())["version"] == record["version"]
        }
        require(len(candidates) == 1, f"Expected one installed copy of {package} {record['version']}")
        destination = candidates.pop()
        require(destination.is_relative_to(modules), f"Package path outside the extracted frontend: {package}")
        shutil.rmtree(destination)
        shutil.copytree(group / "published", destination)
    run(["pnpm", "--dir", "frontend", "build"])

    modfile = project / "source-rebuild.mod"
    shutil.copyfile(project / "go.mod", modfile)
    shutil.copyfile(project / "go.sum", project / "source-rebuild.sum")
    for group in sorted(third_party.glob("*-go")):
        record = json.loads((group / "SOURCE-PROVENANCE.json").read_text())
        if not (group / "go.mod").exists():
            shutil.copyfile(group / "SOURCE-MODULE.mod", group / "go.mod")
        run(["go", "mod", "edit", f"-modfile={modfile}", f"-replace={record['name']}={group}"])
    env.update(GOPROXY="off", GOSUMDB="off")
    run(["go", "build", f"-modfile={modfile}", "-mod=mod", "-buildvcs=false", "-trimpath",
         "-tags", "desktop,wv2runtime.download,production", "-ldflags", linker, "-o", str(output), "."])
    print("Reconstruction completed:", output)


def main() -> None:
    """Read the extraction, executable destination and optional revision from CLI arguments."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("revision", nargs="?")
    args = parser.parse_args()
    root = args.root.resolve()
    output = args.output.absolute()
    try:
        rebuild(root, output, source_revision(root, args.revision))
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"Reconstruction failed: {error}\n")


if __name__ == "__main__":
    main()
