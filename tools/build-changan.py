"""Changan CS55 Plus из общей заготовки кроссовера (assets/fleet45/tucson.glb.bin).
Запуск из корня: python tools/build-changan.py  — пишет assets/fleet45/changan.glb.bin и обновляет distant.glb.bin.
Берём кузов, стёкла, зеркала, номера и колёса; решётка, фары, фонари, бампер и надписи — свои."""
import gzip, json, struct, subprocess, sys, tempfile
from pathlib import Path
import numpy as np

D = Path('assets/fleet45')
raw = gzip.decompress((D/'tucson.glb.bin').read_bytes())
n = struct.unpack('<I', raw[12:16])[0]
doc, blob = json.loads(raw[20:20+n]), raw[28+n:]
def read(i):
    a = doc['accessors'][i]; v = doc['bufferViews'][a['bufferView']]
    t = {5126: '<f4', 5121: 'u1', 5123: '<u2'}[a['componentType']]; s = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
    return np.frombuffer(blob, t, a['count']*s, v.get('byteOffset', 0)+a.get('byteOffset', 0)).reshape(-1, s).copy()
nodes = []
for nd in doc['nodes']:
    p = doc['meshes'][nd['mesh']]['primitives'][0]
    nodes.append([nd['name'], nd['translation'], *(read(p['attributes'][k]) for k in ('POSITION', 'NORMAL', 'COLOR_0')), read(p['indices']).reshape(-1, 3).astype(int)])

name, move, P, N, C, F = nodes[0]
# ---- части заготовки (связные куски одного цвета) ----
ids, w = {}, []
for p, c in zip(np.round(P*2000).astype(int), C): w.append(ids.setdefault((*p, *c), len(ids)))
par = list(range(len(ids)))
def root(x):
    while par[x] != x: par[x] = par[par[x]]; x = par[x]
    return x
for a, b, c in F:
    a, b, c = root(w[a]), root(w[b]), root(w[c]); par[b] = a; par[root(c)] = a
label = np.array([root(x) for x in w])
PAINT, BLACK, CHROME = (67, 113, 171), (1, 1, 2), (124, 146, 165)
DARK, LAMP, RED, WINE, WHITE = (9, 13, 17), (196, 238, 255), (255, 3, 7), (98, 0, 2), (255, 255, 255)
base = tuple(C[np.argmax(P[:, 1])][:3]) if False else (15, 49, 51)
drop = np.zeros(len(P), bool)
for c in np.unique(label):
    s = label == c; lo, hi = P[s].min(0), P[s].max(0); col = tuple(int(x) for x in C[s][0][:3])
    plate = max(abs(lo[0]), abs(hi[0])) < .27 and (lo[1] > .385 and hi[1] < .53 and lo[2] > 2.16 or lo[1] > .61 and hi[1] < .76 and hi[2] < -2.13)
    front, rear = lo[2] > 2.15 and hi[1] < 1, hi[2] < -2.08 and lo[1] < 1
    if (front or rear) and not plate: drop |= s
    if col == base: C[s, :3] = PAINT
    if lo[1] > 1.58 and hi[1] > 1.69 and col == BLACK: C[s, :3] = CHROME              # рейлинги светлые
    if hi[1] < 1.14 and lo[1] > 1.0 and abs(lo[0]+hi[0])/2 > .85 and col == base: C[s, :3] = BLACK   # зеркала чёрные
    if lo[1] > 1.58 and hi[2] < -1.35 and col == base: C[s, :3] = BLACK               # спойлер чёрный
keep = ~drop[F[:, 0]]
F = F[keep]; used = np.unique(F); remap = np.zeros(len(P), int); remap[used] = np.arange(len(used))
P, N, C, F = P[used], N[used], C[used], remap[F]

pos, nor, col, tri = [P], [N], [C], [F]; count = len(P)
def add(pts, normal, faces, color):
    global count
    pos.append(np.array(pts, 'f4')); nor.append(np.tile(np.array(normal, 'f4'), (len(pts), 1)))
    col.append(np.tile(np.array([*color, 255], 'u1'), (len(pts), 1))); tri.append(np.array(faces)+count); count += len(pts)
def plate(poly, z, color, depth=.012, both=True):
    """выпуклая накладка: z>0 — спереди, z<0 — сзади; при both — и зеркально"""
    for m in ((1, -1) if both else (1,)):
        q = [(x*m, y) for x, y in poly]; s = 1 if z > 0 else -1; k = len(q); area = sum(q[i][0]*q[(i+1) % k][1]-q[(i+1) % k][0]*q[i][1] for i in range(k))
        if area*s < 0: q = q[::-1]
        add([(x, y, z) for x, y in q], (0, 0, s), [(0, i, i+1) for i in range(1, k-1)], color)
        if depth:
            for i in range(k):
                (ax, ay), (bx, by) = q[i], q[(i+1) % k]; d = np.array([(by-ay)*s, -(bx-ax)*s, 0.]); d /= np.linalg.norm(d) or 1
                add([(ax, ay, z), (ax, ay, z-s*depth), (bx, by, z-s*depth), (bx, by, z)], d, [(0, 1, 2), (0, 2, 3)], color)
GLYPH = {'C': '01110 10001 10000 10000 10000 10001 01110', 'H': '10001 10001 10001 11111 10001 10001 10001', 'A': '01110 10001 10001 11111 10001 10001 10001',
         'N': '10001 11001 10101 10101 10011 10001 10001', 'G': '01110 10001 10000 10111 10001 10001 01110', 'S': '01111 10000 10000 01110 00001 00001 11110',
         '5': '11111 10000 11110 00001 00001 10001 01110', 'P': '11110 10001 10001 11110 10000 10000 10000', 'L': '10000 10000 10000 10000 10000 10000 11111',
         'U': '10001 10001 10001 10001 10001 10001 01110', ' ': '00000 '*7}
def text(s, x, y, h, z, color, gap=2.2):
    u = h/7; full = len(s)*(5+gap)-gap; side = 1 if z > 0 else -1; cx = -full/2
    for ch in s:
        for r, row in enumerate(GLYPH[ch].split()):
            i = 0
            while i < 5:
                if row[i] == '1':
                    j = i
                    while j < 5 and row[j] == '1': j += 1
                    a, b = x+side*(cx+i)*u, x+side*(cx+j)*u; y1 = y+h/2-r*u
                    plate([(a, y1-u*1.04), (b, y1-u*1.04), (b, y1), (a, y1)], z, color, 0, False); i = j
                else: i += 1
        cx += 5+gap

# ---- перед ----
Z = 2.176
plate([(0, .375), (.40, .375), (.545, .56), (.60, .775), (0, .775)], Z-.006, BLACK, .01)                         # чёрное поле решётки
for r in range(6):                                                                                               # «соты»: хром в центре, к краям растворяются в кузове
    y = .405+r*.066
    for q in range(-9, 10):
        x = (q+(r % 2)*.5)*.088; ax = abs(x); edge = .47+(y-.375)*.34
        if ax > edge+.15 or abs(x) < .3 and y < .55: continue
        k = 1 if ax < edge-.05 else max(.35, 1-(ax-edge+.05)*3.4)
        c = CHROME if ax < edge-.03 else BLACK
        plate([(x-.036*k, y), (x, y-.0135*k), (x+.036*k, y), (x, y+.0135*k)], Z+.004, c, 0, False)
plate([(.30, .800), (.44, .785), (.735, .800), (.745, .905), (.62, .895)], Z, BLACK)                              # узкая фара: корпус
plate([(.33, .806), (.47, .797), (.60, .806), (.60, .828), (.46, .822)], Z+.01, LAMP)                             # дневной огонь
plate([(.625, .815), (.722, .82), (.728, .885), (.64, .878)], Z+.008, LAMP)                                       # линза
plate([(.475, .84), (.60, .845), (.605, .872), (.55, .868)], Z+.008, CHROME, 0)
plate([(.60, .405), (.735, .395), (.735, .62), (.70, .62)], Z, BLACK)                                             # воздухозаборник в углу
plate([(.722, .39), (.742, .39), (.742, .63), (.722, .63)], Z+.012, CHROME); plate([(.50, .378), (.742, .378), (.742, .398), (.52, .398)], Z+.012, CHROME)
for i in range(3): plate([(.635, .44+i*.05), (.715, .44+i*.05), (.715, .458+i*.05), (.645+i*.012, .458+i*.05)], Z+.008, DARK, 0)
plate([(0, .20), (.66, .20), (.70, .345), (0, .345)], Z-.006, BLACK, .01); plate([(0, .235), (.40, .235), (.45, .262), (0, .262)], Z+.006, CHROME)   # нижняя губа
for i in range(2): plate([(0, .285+i*.026), (.52, .285+i*.026), (.52, .293+i*.026), (0, .293+i*.026)], Z+.002, DARK, 0)
text('CHANGAN', 0, .835, .042, Z-.004, CHROME, 3)

# ---- зад ----
B = -2.152
plate([(.24, .895), (.30, .855), (.52, .805), (.755, .80), (.765, .935), (.50, .945), (.25, .945)], B, BLACK)      # фонарь: тёмный корпус
plate([(.262, .905), (.52, .895), (.52, .925), (.262, .928)], B-.012, RED); plate([(.545, .872), (.742, .865), (.742, .915), (.545, .922)], B-.012, RED)
plate([(.56, .825), (.735, .822), (.735, .85), (.56, .855)], B-.010, WINE, 0)
text('CHANGAN', 0, .925, .036, B-.002, CHROME, 2.4); text('CS55 PLUS', -.50, .725, .038, B+.008, CHROME, 1.6)
plate([(.45, .40), (.70, .40), (.70, .425), (.45, .425)], B, RED)                                                 # катафоты
plate([(0, .18), (.70, .18), (.735, .32), (0, .335)], B+.004, BLACK)                                              # диффузор
for i in (0, .13, .26): plate([(i-.008, .19), (i+.008, .19), (i+.008, .27), (i-.008, .27)], B-.012, DARK, .01, i > 0)
plate([(.42, .212), (.63, .212), (.665, .30), (.47, .30)], B-.014, CHROME, .03); plate([(.442, .226), (.618, .226), (.642, .286), (.482, .286)], B-.020, BLACK, 0)

P, N, C, F = np.concatenate(pos), np.concatenate(nor), np.concatenate(col), np.concatenate(tri)
# ---- скругление: сначала дробим длинные рёбра, потом гнём кузов вместе с фарами и решёткой ----
def split(P, N, C, F, need):
    while True:
        P2, N2, C2, mid, out = [P], [N], [C], {}, []; base = len(P); new = []
        def m(i, j):
            k = (min(i, j), max(i, j))
            if k not in mid: mid[k] = base+len(new); new.append(k)
            return mid[k]
        for t in F:
            cut = [need(P[t[i]], P[t[(i+1) % 3]]) for i in range(3)]; c = sum(cut)
            if not c: out.append(t); continue
            while not (cut[0] and (c != 2 or cut[1])): t = np.roll(t, -1); cut = cut[1:]+cut[:1]
            x, y, z = t; a = m(x, y)
            if c == 1: out += [(x, a, z), (a, y, z)]
            elif c == 2: q = m(y, z); out += [(a, y, q), (x, a, q), (x, q, z)]
            else: q, r = m(y, z), m(z, x); out += [(x, a, r), (a, y, q), (r, q, z), (a, q, r)]
        if not new: return P, N, C, F
        i, j = np.array(new).T; n = N[i]+N[j]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
        P, N, C, F = np.concatenate([P, (P[i]+P[j])/2]), np.concatenate([N, n]), np.concatenate([C, C[i]]), np.array(out)
def need(p, q):
    if max(abs(p[2]), abs(q[2])) < 1.5: return False
    return np.hypot(p[0]-q[0], .7*(p[1]-q[1])) > .155 and max(abs(p[0]), abs(q[0])) > .3 or min(abs(p[2]), abs(q[2])) > 1.3 and abs(p[2]-q[2]) > .16
glass = (C[:, :3] == (3, 8, 16)).all(1) & (P[:, 2] < -1.4); P[glass, 2] -= .016; P[glass, 1] += .008      # заднее стекло чуть наружу
P, N, C, F = split(P.astype('f8'), N.astype('f8'), C, F, need)
def step(v, a, b): t = np.clip((v-a)/(b-a), 0, 1); return t*t*(3-2*t)
def bend(p):
    x, y, z = p.T.copy(); ax = np.abs(x); front = z > 0
    w = np.where(front, step(z, 1.50, 2.18), step(-z, 1.50, 2.16))
    side = np.clip((ax-.27)/.65, 0, 1)
    pull = np.where(front, .36, .27)*side**2.1                                          # углы в плане
    pull = pull+np.where(front, .13, .07)*np.clip((y-.76)/.30, 0, 1)**2                 # нос и крышка скругляются кверху
    pull = pull+np.where(front, .09, .07)*np.clip((.36-y)/.18, 0, 1)**1.6               # и подбираются снизу
    low = 1-step(y, 1.02, 1.40); pull = pull*np.where(front, y < 1.12, low)+np.where(front, 0, (1-low)*.10*side**2)
    z = z-np.sign(z)*w*pull
    y = y-np.where(front, .075, .03)*w*step(y, .74, 1.0)*low*(.35+.65*side)           # капот и крылья опускаются к носу
    x = x*(1-np.where(front, .055, .04)*w)
    x = x*(1-.045*step(y, 1.02, 1.62)); roof = step(y, 1.40, 1.62)                      # кабина уже кверху
    y = y-.055*roof*np.clip(ax/.72, 0, 1.1)**2.6                                        # крыша круглее
    y = y-np.clip((y-1.1)/.5, 0, 1)*np.clip(-(z+.1)/1.6, 0, 1)**1.6*.055                # и падает к корме
    return np.stack([x, y, z], 1)
e = 1e-4; J = np.stack([(bend(P+np.eye(3)[i]*e)-bend(P-np.eye(3)[i]*e))/(2*e) for i in range(3)], 2)
N = np.einsum('nij,nj->ni', np.linalg.inv(J).transpose(0, 2, 1), N); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6); P = bend(P)
# мягкие нормали кузова: грани до 52° сглаживаются
paint = (C[:, :3] == PAINT).all(1); FP = F[paint[F[:, 0]]]; rest = F[~paint[F[:, 0]]]
fn = np.cross(P[FP[:, 1]]-P[FP[:, 0]], P[FP[:, 2]]-P[FP[:, 0]]); near = {}
flip = np.einsum('ij,ij->i', fn, N[FP].sum(1)) < 0; fn[flip] *= -1; un = fn/np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
for i, f in enumerate(FP):
    for v in f: near.setdefault(tuple(np.round(P[v]*1500).astype(int)), []).append(i)
vp, vn, key, nf = [], [], {}, []
for i, f in enumerate(FP):
    t = []
    for v in f:
        k = near[tuple(np.round(P[v]*1500).astype(int))]; q = fn[[j for j in k if un[j]@un[i] > .61]].sum(0); q = q/(np.linalg.norm(q) or 1)
        kk = (*np.round(P[v]*2000).astype(int), *np.round(q*60).astype(int))
        if kk not in key: key[kk] = len(vp); vp.append(P[v]); vn.append(q)
        t.append(key[kk])
    nf.append(t)
used = np.unique(rest); remap = np.zeros(len(P), int); remap[used] = np.arange(len(used)); k = len(used)
P, N, C, F = np.concatenate([P[used], vp]), np.concatenate([N[used], vn]), np.concatenate([C[used], np.tile(np.array([*PAINT, 255], 'u1'), (len(vp), 1))]), np.concatenate([remap[rest], np.array(nf)+k])
assert len(P) < 65536
nodes[0] = ['Changan_CS55_Plus', move, P, N, C, F]

out = dict(asset=dict(version='2.0'), scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=[], meshes=[], accessors=[], bufferViews=[],
           materials=[dict(name='Fleet', doubleSided=True, pbrMetallicRoughness=dict(metallicFactor=.18, roughnessFactor=.37))])
data = bytearray()
def put(a, t, kind, **e):
    b = a.astype(t).tobytes(); out['bufferViews'].append(dict(buffer=0, byteOffset=len(data), byteLength=len(b))); data.extend(b); data.extend(bytes(-len(data) % 4))
    out['accessors'].append(dict(bufferView=len(out['bufferViews'])-1, componentType={'<f4': 5126, 'u1': 5121, '<u2': 5123}[t], count=a.size if kind == 'SCALAR' else len(a), type=kind, **e)); return len(out['accessors'])-1
for nm, mv, p, q, c, f in nodes:
    prim = dict(attributes=dict(POSITION=put(p, '<f4', 'VEC3', min=[float(x) for x in p.min(0)], max=[float(x) for x in p.max(0)]), NORMAL=put(q, '<f4', 'VEC3'), COLOR_0=put(c, 'u1', 'VEC4', normalized=True)), indices=put(f.reshape(-1), '<u2', 'SCALAR'), material=0)
    out['nodes'].append(dict(name=nm, mesh=len(out['meshes']), translation=mv)); out['meshes'].append(dict(name=nm, primitives=[prim]))
out['buffers'] = [dict(byteLength=len(data))]
js = json.dumps(out, separators=(',', ':')).encode(); js += b' '*(-len(js) % 4)
glb = struct.pack('<4s4I', b'glTF', 2, 28+len(js)+len(data), len(js), 0x4e4f534a)+js+struct.pack('<II', len(data), 0x4e4942)+data
(D/'changan.glb.bin').write_bytes(gzip.compress(glb, 9, mtime=0))
print('changan', len(F), 'tris', len(P), 'verts')
# дальние упрощённые копии собираются из всех машин сразу
with tempfile.TemporaryDirectory() as t:
    old = {}
    for f in D.glob('*.glb.bin'):
        if f.name == 'distant.glb.bin': continue
        old[f] = f.read_bytes(); (Path(t)/f.name[:-4]).write_bytes(gzip.decompress(old[f]) if old[f][0] == 31 else old[f])
    subprocess.check_call([sys.executable, 'tools/build-fleet.py', t])
    for f, b in old.items(): f.write_bytes(b)
