#!/usr/bin/env python3
"""Собрать архив для itch.io: только то, что нужно игре, index.html в корне. python3 tools/pack-itch.py out.zip"""
import re, sys, zipfile
from pathlib import Path
root = Path(__file__).resolve().parent.parent
out = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/astana-rush-itch.zip")
files = [root / "index.html", root / "manifest.webmanifest", root / "MOTION_AUDIO_LICENSE.md", root / "Single-Car-1s.mp3"]
for folder in ("src", "assets", "lib", "icons"):
    files += [p for p in sorted((root / folder).rglob("*")) if p.is_file() and "exporters" not in p.parts]
html = files[0].read_text()
html = re.sub(r'<html lang="ru">', '<html lang="en">', html, count=1)
html = html.replace("Беги по улицам Астаны, доставляй заказы и прыгай по крышам машин. Бесплатная игра прямо в браузере телефона.",
                    "Run through Astana, deliver orders and leap across car roofs. A free 3D runner in your browser.")
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    z.writestr("index.html", html)
    for p in files[1:]:
        z.write(p, p.relative_to(root).as_posix())
print(out, len(files), "files", round(out.stat().st_size / 1e6, 1), "MB")
