#!/usr/bin/env python3
"""Refresh the content stamps in sw.js. Run after every version bump or any change in assets/, lib/ or icons/."""
import hashlib, json, re
from pathlib import Path

root = Path(__file__).resolve().parent.parent
sw = root / "sw.js"
text = sw.read_text()
version = re.search(r"astana-rush-v([\d.]+)'", text).group(1)
stamps = {p.relative_to(root).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()[:10]
          for folder in ("assets", "lib", "icons") for p in sorted((root / folder).rglob("*")) if p.is_file()}
block = f"/*STAMP*/\nconst STAMP_FOR = '{version.replace('.', '_')}';\nconst STAMPS = {json.dumps(stamps, separators=(',', ':'), ensure_ascii=False)};\n/*END*/"
sw.write_text(re.sub(r"/\*STAMP\*/.*?/\*END\*/", lambda _: block, text, flags=re.S))
print(version, len(stamps), "files")
