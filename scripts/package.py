#!/usr/bin/env python3
"""Build readable, deterministic unsigned Firefox packages; no network/build deps."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
STAMP = (2020, 1, 1, 0, 0, 0)


def archive(target, entries):
    with zipfile.ZipFile(target, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as out:
        for source, name in sorted(entries, key=lambda entry: entry[1]):
            if source.is_symlink() or not source.is_file():
                raise ValueError(f"Not a regular file: {source.relative_to(ROOT)}")
            if not source.resolve().is_relative_to(ROOT):
                raise ValueError("Files must be inside the repository")
            info = zipfile.ZipInfo(name, STAMP)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            info.compress_type = zipfile.ZIP_DEFLATED
            out.writestr(info, source.read_bytes(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    with zipfile.ZipFile(target) as result:
        if result.testzip() is not None:
            raise ValueError("Archive integrity check failed")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", action="store_true", help="Package Git-tracked source files for review")
    args = parser.parse_args()
    manifest = json.loads((ROOT / "extension/manifest.json").read_text(encoding="utf-8"))
    version = manifest["version"]
    package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    if version != package["version"]:
        raise ValueError("package.json and manifest.json versions must match")
    DIST.mkdir(exist_ok=True)
    if args.source:
        result = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, check=True, capture_output=True)
        files = [Path(name) for name in result.stdout.decode().split("\0") if name]
        if not files:
            raise ValueError("Track source files in Git before building the source archive")
        forbidden = {"node_modules", "dist", "upload", "snapshots-private", ".git", "test-results"}
        if any(forbidden.intersection(path.parts) for path in files):
            raise ValueError("Unexpected generated/private directory tracked in Git")
        target = DIST / f"chat-no-whatsapp-source-{version}.zip"
        archive(target, [(ROOT / path, f"chat-no-whatsapp/{path.as_posix()}") for path in files])
        outputs = [target]
    else:
        extension = ROOT / "extension"
        entries = []
        for path in extension.rglob("*"):
            if path.is_dir():
                continue
            relative = path.relative_to(extension)
            if path.suffix not in {".js", ".css", ".json", ".html", ".svg", ".png", ".webp"} or any(part.startswith(".") for part in relative.parts):
                raise ValueError(f"Unexpected extension file: {relative}")
            entries.append((path, relative.as_posix()))
        entries.extend((ROOT / name, name) for name in ("LICENSE", "PRIVACY.md", "THIRD_PARTY_NOTICES.md"))
        target = DIST / f"chat-no-whatsapp-{version}.zip"
        archive(target, entries)
        xpi = target.with_suffix(".xpi")
        shutil.copyfile(target, xpi)
        outputs = [target, xpi]
    checksums = []
    for path in sorted(DIST.glob("*.zip")) + sorted(DIST.glob("*.xpi")):
        checksums.append(f"{hashlib.sha256(path.read_bytes()).hexdigest()}  {path.name}\n")
    (DIST / "SHA256SUMS").write_text("".join(checksums), encoding="utf-8")
    for path in outputs:
        print(f"{path.relative_to(ROOT)} ({path.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
