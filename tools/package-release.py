#!/usr/bin/env python3
"""Build a runtime-only ZIP from the repository root. This is the web build, not a Yandex SDK build."""
import argparse
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("output", type=Path, help="Destination ZIP file")
args = parser.parse_args()
files = [root / p for p in ("index.html","stats.html","sw.js","manifest.webmanifest","og.jpg")]
for folder in ("src", "assets", "lib", "icons"):
    files.extend(p for p in (root / folder).rglob("*") if p.is_file())
# License files under assets and lib are part of the build.
if not all(p.is_file() for p in files) or not all((root / p).is_dir() for p in ("src","assets","lib","icons")):
    raise SystemExit("Incomplete checkout")
destination = args.output.resolve()
destination.parent.mkdir(parents=True, exist_ok=True)
if destination in files:
    raise SystemExit("Do not overwrite a runtime file")
with ZipFile(destination, "w", ZIP_DEFLATED, compresslevel=9) as archive:
    for file in sorted(files):
        archive.write(file, file.relative_to(root).as_posix())
with ZipFile(destination) as archive:
    assert archive.testzip() is None
    assert "index.html" in archive.namelist()
    print(f"{len(archive.infolist())} entries | {sum(x.file_size for x in archive.infolist()):,} bytes unpacked | {destination.stat().st_size:,} bytes ZIP")
