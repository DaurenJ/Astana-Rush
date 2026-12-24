"""Скругляет весь автопарк из исходных угловатых кузовов и пересобирает дальние копии. Запуск из корня: python tools/round-fleet.py"""
import gzip, subprocess, sys, tempfile
from pathlib import Path
from fleet_round import load, original, round_body, save

D = Path('assets/fleet45')
SEDAN = dict(plan=(.40, .32), nose=.15, tail=.10, drop=.085, crown=.05, fall=.03, taper=.05, hatch=False)
SUV = dict()
BIG = dict(plan=(.27, .20), nose=.09, tail=.05, drop=.05, crown=.045, fall=.02, taper=.035)       # Land Cruiser остаётся крупным и прямым
STYLE = dict(camry=SEDAN, cobalt={**SEDAN, 'plan': (.36, .28)}, taxi={**SEDAN, 'plan': (.36, .28)}, sonata=SEDAN, k5=SEDAN, police=SEDAN, wcar=SEDAN, limo=SEDAN,
             tucson=SUV, crossover=SUV, byd={**SUV, 'nose': .15, 'drop': .09}, cruiser=BIG, govcar=BIG)
for name, style in STYLE.items():
    nodes = load(original(name)); nm, mv, P, N, C, F = nodes[0]
    main = C[0]; body = P[(C == main).all(1)]                       # первый кусок — нижняя часть кузова
    belt = body[abs(body[:, 0]) > .88][:, 1].max(); low = body[body[:, 1] < 1.2]
    zf, zr = P[(C == main).all(1) & (abs(P[:, 0]) > .5) & (P[:, 1] < .6)][:, 2].max(), P[(C == main).all(1) & (abs(P[:, 0]) > .5) & (P[:, 1] < .6)][:, 2].min()
    top = {'camry': .98, 'police': .98, 'wcar': .98, 'limo': .99, 'cobalt': 1.01, 'taxi': 1.01, 'sonata': .97, 'k5': .96, 'tucson': 1.04, 'crossover': 1.03, 'byd': 1.03, 'cruiser': 1.13, 'govcar': 1.13}[name]
    roof = body[abs(body[:, 0]) < .8][:, 1].max(); before = len(F)
    nodes[0] = [nm, mv, *round_body(P, N, C, F, zf=zf, zr=zr, top=top, roof=roof, **style)]
    save(nodes, D/(name+'.glb.bin')); print(name, 'zf %.2f zr %.2f top %.2f roof %.2f' % (zf, zr, top, roof), before, '->', len(nodes[0][5]))
subprocess.check_call([sys.executable, 'tools/build-changan.py'])
with tempfile.TemporaryDirectory() as t:                            # дальние упрощённые копии — из всех машин сразу
    old = {f: f.read_bytes() for f in D.glob('*.glb.bin') if f.name != 'distant.glb.bin'}
    for f, b in old.items(): (Path(t)/f.name[:-4]).write_bytes(gzip.decompress(b) if b[0] == 31 else b)
    subprocess.check_call([sys.executable, 'tools/build-fleet.py', t])
    for f, b in old.items(): f.write_bytes(b)
