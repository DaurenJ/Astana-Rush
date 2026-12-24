"""Скругление кузовов общей заготовки автопарка: углы в плане, нос, корма, крыша и мягкие нормали."""
import gzip, json, struct, subprocess
import numpy as np

SOURCE = 'f25a6451594644d5b891b14ef1189df62578a3f5'      # версия с исходными угловатыми кузовами
def original(name):
    d = subprocess.check_output(['git', 'show', f'{SOURCE}:assets/fleet45/{name}.glb.bin'])
    return gzip.decompress(d) if d[0] == 31 else d

def load(raw):
    n = struct.unpack('<I', raw[12:16])[0]; doc, blob = json.loads(raw[20:20+n]), raw[28+n:]; nodes = []
    def read(i):
        a = doc['accessors'][i]; v = doc['bufferViews'][a['bufferView']]
        t = {5126: '<f4', 5121: 'u1', 5123: '<u2'}[a['componentType']]; s = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
        return np.frombuffer(blob, t, a['count']*s, v.get('byteOffset', 0)+a.get('byteOffset', 0)).reshape(-1, s).copy()
    for nd in doc['nodes']:
        p = doc['meshes'][nd['mesh']]['primitives'][0]
        nodes.append([nd['name'], nd['translation'], *(read(p['attributes'][k]) for k in ('POSITION', 'NORMAL', 'COLOR_0')), read(p['indices']).reshape(-1, 3).astype(int)])
    return nodes

def save(nodes, path):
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
    path.write_bytes(gzip.compress(glb, 9, mtime=0))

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
def step(v, a, b): t = np.clip((v-a)/(b-a), 0, 1); return t*t*(3-2*t)

GLASS = (3, 8, 16)
def round_body(P, N, C, F, zf, zr, top, roof, plan=(.36, .27), nose=.13, tail=.07, drop=.075, crown=.055, fall=.055, taper=.045, hatch=True, detail=.25):
    """zf, zr — нос и корма кузова; top — верх пояса; roof — верх крыши; hatch — багажник вместе со стеклом"""
    # номер того же цвета, что кузов: чуть меняем, чтобы перекраска кузова его не трогала
    link = list(range(len(P)))
    def top_of(i):
        while link[i] != i: link[i] = link[link[i]]; i = link[i]
        return i
    for a, b, c in F: a, b, c = top_of(a), top_of(b), top_of(c); link[b] = a; link[top_of(c)] = a
    part = np.array([top_of(i) for i in range(len(P))]); C = C.copy(); main = C[0].copy()
    for k in np.unique(part[(C == main).all(1) & (np.abs(P[:, 0]) < .275) & ((P[:, 2] > zf) | (P[:, 2] < zr))]):
        m = part == k
        if np.abs(P[m, 0]).max() < .275 and np.ptp(P[m, 2]) < .05: C[m, :3] = np.minimum(C[m, :3], 254)-1
    P, N = P.astype('f8'), N.astype('f8'); h = top/1.04; zr = abs(zr)
    if hatch:
        g = (C[:, :3] == GLASS).all(1) & (P[:, 2] < -zr*.6) & (np.abs(N[:, 2]) > .2); P[g, 2] -= .016; P[g, 1] += .008      # заднее стекло чуть наружу
    trim = ~(C == C[0]).all(1); P[trim & (P[:, 2] > zf), 2] += .016; P[trim & (P[:, 2] < -zr), 2] -= .012      # накладки чуть выше кузова
    def need(p, q):
        z = max(p[2], q[2]) if p[2]+q[2] > 0 else min(p[2], q[2]); end = zf if z > 0 else zr; far = abs(z) > end-.65
        return bool(far and np.hypot(p[0]-q[0], .7*(p[1]-q[1])) > detail and max(abs(p[0]), abs(q[0])) > .3 or min(abs(p[2]), abs(q[2])) > end-.85 and abs(p[2]-q[2]) > .26
                    or min(p[1], q[1]) > roof-.06 and abs(p[0]-q[0]) > .45)
    P, N, C, F = split(P, N, C, F, need)
    def bend(p):
        x, y, z = p.T.copy(); ax = np.abs(x); front = z > 0; v = y/h
        w = np.where(front, step(z, zf-.65, zf+.03), step(-z, zr-.63, zr+.03)); side = np.clip((ax-.27)/.65, 0, 1)
        pull = np.where(front, *plan)*side**2.1                                         # углы в плане
        pull = pull+np.where(front, nose, tail)*np.clip((v-.76)/.30, 0, 1)**2           # нос и крышка скругляются кверху
        pull = pull+np.where(front, .09, .07)*np.clip((.36-v)/.18, 0, 1)**1.6           # и подбираются снизу
        low = 1-step(v, 1.02, 1.40); pull = pull*np.where(front, v < 1.12, low)+np.where(front, 0, (1-low)*.10*side**2)
        z = z-np.sign(z)*w*pull
        y = y-np.where(front, drop, .03)*w*step(v, .74, 1.0)*low*(.35+.65*side)          # капот и крылья опускаются к носу
        x = x*(1-np.where(front, .055, .04)*w)*(1-taper*step(y, top-.02, roof-.02))      # кабина уже кверху
        y = y-crown*step(y, roof-.24, roof-.02)*np.clip(ax/.72, 0, 1.1)**2.6             # крыша круглее
        y = y-np.clip((y-top-.06)/(roof-top-.10), 0, 1)*np.clip(-(z+.1)/(zr-.5), 0, 1)**1.6*fall     # и падает к корме
        return np.stack([x, y, z], 1)
    e = 1e-4; J = np.stack([(bend(P+np.eye(3)[i]*e)-bend(P-np.eye(3)[i]*e))/(2*e) for i in range(3)], 2)
    N = np.einsum('nij,nj->ni', np.linalg.inv(J).transpose(0, 2, 1), N); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6); P = bend(P)
    # мягкие нормали: грани одного цвета до 52° сглаживаются
    fn = np.cross(P[F[:, 1]]-P[F[:, 0]], P[F[:, 2]]-P[F[:, 0]]); fn[np.einsum('ij,ij->i', fn, N[F].sum(1)) < 0] *= -1
    un = fn/np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12); q = np.round(P*1500).astype(int); near = {}
    for i, f in enumerate(F):
        for v in f: near.setdefault((*q[v], *C[v]), []).append(i)
    vp, vn, vc, key, nf = [], [], [], {}, []
    for i, f in enumerate(F):
        t = []
        for v in f:
            k = near[(*q[v], *C[v])]; m = fn[[j for j in k if un[j]@un[i] > .61]].sum(0); m = m/(np.linalg.norm(m) or 1)
            kk = (*q[v], *C[v], *np.round(m*50).astype(int))
            if kk not in key: key[kk] = len(vp); vp.append(P[v]); vn.append(m); vc.append(C[v])
            t.append(key[kk])
        if len(set(t)) == 3: nf.append(t)
    assert len(vp) < 65536
    return np.round(np.array(vp)*1024)/1024, np.round(np.array(vn)*32)/32, np.array(vc), np.array(nf)      # округление: gzip сжимает вдвое лучше
