#!/usr/bin/env python3
"""Yandex Games runtime archive; root HTML, no PWA, no external leaderboard or developer tests."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import sys
root=Path(__file__).resolve().parent.parent
destination=Path(sys.argv[1]).resolve()
skip={'src/install.js','src/share.js','assets/nomad_energy.webp','assets/nomad_energy.png'}
files=[root/'index.html',root/'game.bundle.js']
assert (root/'game.bundle.js').is_file(), 'Run node tools/bundle-yandex.mjs first'
for directory in ('src','assets','lib','icons'):
    files.extend(p for p in (root/directory).rglob('*') if p.is_file() and p.relative_to(root).as_posix() not in skip and not p.relative_to(root).as_posix().startswith('assets/sfx/'))
with ZipFile(destination,'w',ZIP_DEFLATED,compresslevel=9) as out:
    for file in sorted(files):
        name=file.relative_to(root).as_posix()
        assert name.isascii(),name
        out.write(file,name)
with ZipFile(destination) as out:
    assert out.testzip() is None
    assert 'index.html' in out.namelist()
    size=sum(i.file_size for i in out.infolist())
    assert size<100_000_000
    assert all(i.filename not in skip and not i.filename.startswith('assets/sfx/') for i in out.infolist())
    print(f'{len(out.infolist())} files | {size:,} bytes extracted | {destination.stat().st_size:,} bytes ZIP')
