"""Машины Astana Rush в Blender: python3 tools/blender/cars.py → assets/cars.glb
(нужен модуль bpy: pip install bpy; для сжатия — Node и npx)

Кузов строится «лофтом»: вдоль машины ставятся сечения-суперэллипсы (скруглённый прямоугольник),
высота и ширина каждого сечения берутся из профиля модели. Потом колёсные арки вырезаются
булевой операцией, поверхность сглаживается. Материалы называются по ролям (paint, glass, dark,
chrome, headl, taill, tyre, rim) — в игре им ставятся свои материалы, цвет кузова выбирается случайно.

Оси игры: x — ширина, y — вверх, z — вперёд. В Blender: x, z — вверх, −y — вперёд
(glTF-экспорт переводит Blender (x, y, z) в (x, z, −y)).
"""
import math
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]

# размеры совпадают с CAR_MODELS в src/props.js (хитбоксы не меняются)
MODELS = {
    # L — длина, W — ширина, H — высота, bot — низ кузова, belt — линия окон,
    # nose/tail — высота капота/багажника у краёв, ws/rw — где начинаются лобовое и заднее стекло (по z),
    # wsTop/rwTop — где они встречаются с крышей, r — радиус колеса
    'camry':  dict(L=4.45, W=1.82, H=1.54, bot=0.24, belt=0.96, nose=0.74, tail=0.95, ws=1.08, wsTop=0.12, rwTop=-0.78, rw=-1.62, r=0.34, hood=0.9, trunk=-1.95, kind='sedan'),
    'cobalt': dict(L=4.3,  W=1.74, H=1.56, bot=0.26, belt=0.98, nose=0.8,  tail=0.97, ws=0.82, wsTop=0.0,  rwTop=-0.9,  rw=-1.45, r=0.32, hood=0.62, trunk=-1.82, kind='sedan'),
    'cruiser':dict(L=4.5,  W=1.85, H=1.62, bot=0.4,  belt=1.06, nose=1.0,  tail=1.04, ws=1.2,  wsTop=0.62, rwTop=-2.05, rw=-2.2,  r=0.39, hood=1.1, trunk=-2.2,  kind='suv'),
    'tucson': dict(L=4.45, W=1.84, H=1.6,  bot=0.36, belt=1.0,  nose=0.88, tail=1.0,  ws=1.12, wsTop=0.36, rwTop=-1.82, rw=-2.06, r=0.37, hood=1.0, trunk=-2.1,  kind='cross'),
}

COLORS = {  # только для превью в Blender; в игре материалы свои
    'paint': (0.85, 0.85, 0.84, 1), 'glass': (0.04, 0.07, 0.1, 1), 'dark': (0.02, 0.02, 0.025, 1),
    'chrome': (0.7, 0.72, 0.75, 1), 'headl': (1, 0.97, 0.85, 1), 'taill': (0.6, 0.03, 0.03, 1),
    'tyre': (0.015, 0.015, 0.017, 1), 'rim': (0.55, 0.57, 0.6, 1), 'grey': (0.12, 0.12, 0.13, 1),
}
MATS = {}


def mat(name):
    if name not in MATS:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = COLORS[name]
        m.diffuse_color = COLORS[name]   # для превью в Workbench
        MATS[name] = m
    return MATS[name]


def smooth_profile(pts, n):
    """Ломаная (z, y) → n значений y на равномерной сетке z, со сглаживанием углов."""
    zs = [pts[0][0] + (pts[-1][0] - pts[0][0]) * i / (n - 1) for i in range(n)]

    def lerp(z):
        for (z0, y0), (z1, y1) in zip(pts, pts[1:]):
            if (z - z0) * (z - z1) <= 0 and z1 != z0:
                return y0 + (y1 - y0) * (z - z0) / (z1 - z0)
        return pts[0][1] if abs(z - pts[0][0]) < abs(z - pts[-1][0]) else pts[-1][1]

    ys = [lerp(z) for z in zs]
    for _ in range(3):  # скругляем изломы капота и стёкол
        ys = [ys[0]] + [(ys[i - 1] + 2 * ys[i] + ys[i + 1]) / 4 for i in range(1, n - 1)] + [ys[-1]]
    return zs, ys


def superellipse(cx, w, y0, y1, n_exp, segs):
    """Сечение: скруглённый прямоугольник шириной w, от y0 до y1. Возвращает точки (x, y)."""
    out = []
    for i in range(segs):
        a = 2 * math.pi * i / segs
        c, s = math.cos(a), math.sin(a)
        x = cx + w / 2 * math.copysign(abs(c) ** (2 / n_exp), c)
        y = (y0 + y1) / 2 + (y1 - y0) / 2 * math.copysign(abs(s) ** (2 / n_exp), s)
        out.append((x, y))
    return out


def loft(name, sections, material):
    """sections: [(z, [(x, y), ...]), ...] — одинаковое число точек; торцы закрываются."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = []
    for z, pts in sections:
        rings.append([bm.verts.new((x, -z, y)) for x, y in pts])
    k = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(k):
            j = (i + 1) % k
            bm.faces.new((a[i], a[j], b[j], b[i]))
    for ring, flip in ((rings[0], True), (rings[-1], False)):
        c = bm.verts.new(sum((v.co for v in ring), Vector()) / k)
        for i in range(k):
            j = (i + 1) % k
            bm.faces.new((ring[j], ring[i], c) if flip else (ring[i], ring[j], c))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(mat(material))
    return ob


def end_taper(z, h, k=0.11, span=0.45):
    """Сужение кузова к бамперам: в плане углы скруглены."""
    d = min(z + h, h - z)
    if d >= span:
        return 1.0
    t = 1 - d / span
    return 1 - k * t * t


def body(m):
    h = m['L'] / 2
    n = 28
    nose_top = m['nose']
    # верх нижней части кузова: бампер → капот → линия окон → багажник → бампер
    pts = [(-h, m['tail'] - 0.22), (-h + 0.08, m['tail']), (m['trunk'], m['tail'] + 0.03), (m['rw'], m['belt']),
           (m['ws'], m['belt']), (m['hood'], nose_top + 0.06), (h - 0.08, nose_top), (h, nose_top - 0.24)]
    if m['kind'] == 'suv':  # у внедорожника капот почти плоский, корма вертикальная
        pts = [(-h, m['tail'] - 0.1), (-h + 0.05, m['belt'] - 0.02), (m['ws'], m['belt']), (m['hood'], nose_top + 0.03),
               (h - 0.06, nose_top), (h, nose_top - 0.16)]
    zs, ys = smooth_profile(pts, n)
    secs = []
    for z, yt in zip(zs, ys):
        w = m['W'] * end_taper(z, h)
        yb = m['bot'] + (0.06 if abs(z) > h - 0.3 else 0)
        secs.append((z, superellipse(0, w, yb, yt, 5.0, 16)))
    ob = loft('body', secs, 'paint')
    # колёсные арки
    for wz in wheel_z(m):
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=m['r'] + 0.07, depth=m['W'] + 0.4,
                                            location=(0, -wz, m['r'] + 0.02), rotation=(0, math.pi / 2, 0))
        cut = bpy.context.object
        cut.data.materials.append(mat('dark'))
        mod = ob.modifiers.new('arch', 'BOOLEAN')
        mod.operation = 'DIFFERENCE'
        mod.object = cut
        mod.solver = 'EXACT'
        mod.material_mode = 'TRANSFER'
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.modifier_apply(modifier='arch')
        bpy.data.objects.remove(cut)
    return ob


def wheel_z(m):
    h = m['L'] / 2
    return (h - 0.98, -(h - 0.92))


def greenhouse(m):
    """Стёкла и крыша: лофт от линии окон до крыши, с завалом боковин внутрь."""
    top = m['H']
    A, B, C, D = (m['ws'], m['belt']), (m['wsTop'], top), (m['rwTop'], top), (m['rw'], m['belt'])
    n = 16
    zs = [D[0] + (A[0] - D[0]) * i / (n - 1) for i in range(n)]
    secs = []
    for z in zs:
        if z >= B[0]:
            t = min(1, max(0, (A[0] - z) / (A[0] - B[0])))
            y = A[1] + (B[1] - A[1]) * math.sin(t * math.pi / 2) ** 0.8
        elif z <= C[0]:
            t = min(1, max(0, (z - D[0]) / (C[0] - D[0])))
            y = D[1] + (C[1] - D[1]) * math.sin(t * math.pi / 2) ** 0.8
        else:
            y = top + 0.02 * math.sin(math.pi * (z - C[0]) / (B[0] - C[0]))
        y = max(y, m['belt'] + 0.03)
        wb = m['W'] - 0.12
        wt = m['W'] - 0.12 - 0.38 * (y - m['belt']) / (top - m['belt'] + 1e-6)
        pts = []
        # трапеция со скруглением: низ шире, верх уже
        for x, yy in superellipse(0, 1, 0, 1, 6.0, 14):
            f = yy  # 0..1 по высоте
            pts.append((x * (wb + (wt - wb) * f), m['belt'] - 0.04 + (y - m['belt'] + 0.04) * f))
        secs.append((z, pts))
    glass = loft('glass', secs, 'glass')
    # крыша — тонкая скруглённая «шапка» поверх верха стёкол
    roof_secs = []
    for z, pts in secs:
        if not (C[0] - 0.22 <= z <= B[0] + 0.18):
            continue
        ytop = max(p[1] for p in pts)
        wt = max(abs(p[0]) for p in pts if p[1] > ytop - 0.1) * 2 + 0.04
        roof_secs.append((z, superellipse(0, wt, ytop - 0.09, ytop + 0.02, 4.0, 12)))
    roof = loft('roof', roof_secs, 'paint')
    return glass, roof


def box(name, size, loc, material, bevel=0.02, rot=(0, 0, 0)):
    """rot — в осях игры: (вокруг x, вокруг y-вверх, вокруг z-вперёд)."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(loc[0], -loc[2], loc[1]))
    ob = bpy.context.object
    ob.name = name
    ob.scale = (size[0], size[2], size[1])
    ob.rotation_euler = (rot[0], -rot[2], rot[1])
    bpy.ops.object.transform_apply(location=False, scale=True, rotation=True)
    if bevel and max(size) > 0.3:   # мелочь без фасок — экономим треугольники
        mod = ob.modifiers.new('b', 'BEVEL')
        mod.width = bevel
        mod.segments = 1
        bpy.ops.object.modifier_apply(modifier='b')
    ob.data.materials.append(mat(material))
    return ob


def wheel(m, x, z):
    r = m['r']
    side = 1 if x > 0 else -1
    bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=r, depth=0.24, location=(x, -z, r), rotation=(0, math.pi / 2, 0))
    tyre = bpy.context.object
    mod = tyre.modifiers.new('b', 'BEVEL')
    mod.width = 0.05
    mod.segments = 1
    bpy.ops.object.modifier_apply(modifier='b')
    tyre.data.materials.append(mat('tyre'))
    parts = [tyre]
    # диск: обод и пять спиц
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=r * 0.62, depth=0.02, location=(x + side * 0.121, -z, r), rotation=(0, math.pi / 2, 0))
    disc = bpy.context.object
    disc.data.materials.append(mat('grey'))
    parts.append(disc)
    for i in range(5):
        a = 2 * math.pi * i / 5
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x + side * 0.128, -z + math.cos(a) * r * 0.3, r + math.sin(a) * r * 0.3))
        sp = bpy.context.object
        sp.scale = (0.02, 0.07, r * 0.6)
        sp.rotation_euler = (a + math.pi / 2, 0, 0)
        bpy.ops.object.transform_apply(scale=True, rotation=True)
        sp.data.materials.append(mat('rim'))
        parts.append(sp)
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=r * 0.13, depth=0.03, location=(x + side * 0.13, -z, r), rotation=(0, math.pi / 2, 0))
    hub = bpy.context.object
    hub.data.materials.append(mat('rim'))
    parts.append(hub)
    return parts


def details(m, key):
    h = m['L'] / 2
    W = m['W']
    out = []
    nz = h - 0.03
    for s in (-1, 1):
        # фары: у седанов узкие и вытянутые к крылу, у внедорожника крупные
        if m['kind'] == 'suv':
            out.append(box('hl', (0.36, 0.17, 0.1), (s * (W / 2 - 0.27), m['nose'] - 0.12, nz), 'headl', 0.03))
        else:
            out.append(box('hl', (0.46, 0.08, 0.14), (s * (W / 2 - 0.3), m['nose'] - 0.07, nz - 0.12), 'headl', 0.025, rot=(0.35, s * 0.18, 0)))
        # фонари: заходят на боковину
        tl = box('tl', (0.42, 0.12 if m['kind'] != 'suv' else 0.32, 0.12), (s * (W / 2 - 0.25), m['tail'] - (0.1 if m['kind'] != 'suv' else 0.25), -h + 0.03), 'taill', 0.03)
        out.append(tl)
        # зеркала
        mi = box('mirror', (0.16, 0.11, 0.08), (s * (W / 2 + 0.03), m['belt'] + 0.1, m['ws'] - 0.12), 'paint', 0.03)
        out.append(mi)
        out.append(box('mirror_b', (0.05, 0.05, 0.05), (s * (W / 2 - 0.05), m['belt'] + 0.06, m['ws'] - 0.1), 'dark', 0))
        # ручки дверей и порог
        for dz in ():
            out.append(box('handle', (0.03, 0.03, 0.14), (s * (W / 2 + 0.005), m['belt'] - 0.12, dz), 'chrome' if key == 'cruiser' else 'dark', 0))
    # стойки между окнами и тёмная кромка стёкол
    yb = m['belt'] + (m['H'] - m['belt']) * 0.5
    zb = (m['wsTop'] + m['rwTop']) / 2 + 0.1
    for s in (-1, 1):
        lean = 0.19 * (yb - m['belt']) / (m['H'] - m['belt'])
        out.append(box('bpillar', (0.04, m['H'] - m['belt'] - 0.06, 0.1), (s * ((W - 0.12) / 2 - lean + 0.005), yb, zb), 'dark', 0, rot=(0, 0, -s * 0.2)))
        out.append(box('trim', (0.03, 0.03, m['ws'] - m['rw'] - 0.1), (s * ((W - 0.12) / 2 + 0.01), m['belt'] - 0.02, (m['ws'] + m['rw']) / 2), 'chrome' if m['kind'] == 'sedan' else 'dark', 0))
    # решётка радиатора, нижний воздухозаборник, задний бампер
    if key == 'cruiser':
        out.append(box('grille', (0.95, 0.34, 0.06), (0, m['nose'] - 0.24, h + 0.0), 'chrome', 0.03))
        for i in range(4):
            out.append(box('gbar', (0.86, 0.025, 0.04), (0, m['nose'] - 0.36 + i * 0.08, h + 0.03), 'dark', 0))
    elif key == 'camry':
        out.append(box('grille', (0.55, 0.06, 0.06), (0, m['nose'] - 0.08, h - 0.01), 'dark', 0.02))
        out.append(box('intake', (1.3, 0.24, 0.06), (0, m['bot'] + 0.2, h - 0.02), 'dark', 0.04))
        out.append(box('logo', (0.12, 0.08, 0.04), (0, m['nose'] - 0.08, h + 0.02), 'chrome', 0.01))
    else:
        out.append(box('grille', (0.75, 0.16, 0.06), (0, m['nose'] - 0.15, h - 0.01), 'dark', 0.03))
        out.append(box('intake', (1.05, 0.14, 0.06), (0, m['bot'] + 0.16, h - 0.02), 'dark', 0.03))
    out.append(box('rbump', (W - 0.2, 0.1, 0.06), (0, m['bot'] + 0.07, -h + 0.02), 'dark', 0.02))
    if key == 'cruiser':
        for s in (-1, 1):
            out.append(box('rail', (0.05, 0.05, m['wsTop'] - m['rwTop'] - 0.3), (s * (W / 2 - 0.22), m['H'] + 0.04, (m['wsTop'] + m['rwTop']) / 2), 'dark', 0))
    return out


def build(key, m):
    parts = [body(m), *greenhouse(m), *details(m, key)]
    W = m['W']
    for z in wheel_z(m):
        for s in (-1, 1):
            parts += wheel(m, s * (W / 2 - 0.12), z)
    for p in parts:
        p.select_set(False)
    # гладкие кузов, стёкла и крыша; остальное — плоско
    for p in parts:
        if p.data.name.startswith(('body', 'glass', 'roof')):
            for poly in p.data.polygons:
                poly.use_smooth = True
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    ob = bpy.context.object
    ob.name = key
    ob.data.name = key
    # нормали: гладко, но острые рёбра (арки, торцы) — жёсткие
    bpy.ops.object.shade_auto_smooth(angle=math.radians(40)) if hasattr(bpy.ops.object, 'shade_auto_smooth') else None
    # убираем лишнее: слияние близких вершин
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=0.0005)
    bpy.ops.object.mode_set(mode='OBJECT')
    ob.location = (0, 0, 0)
    return ob


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for key, m in MODELS.items():
        ob = build(key, m)
        ob.location.x = 0
        tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
        print(f'{key}: {tris} треугольников')
    out = ROOT / 'assets' / 'cars.glb'
    bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_apply=True, export_yup=True,
                              export_materials='EXPORT', export_normals=True,
                              export_animations=False, export_skins=False, export_morph=False)
    # сжатие для телефонов: квантование вершин и meshopt (в игре — MeshoptDecoder)
    import subprocess
    tmp = '/tmp/cars_q.glb'
    subprocess.run(['npx', '-y', '@gltf-transform/cli@4', 'quantize', str(out), tmp], check=True)
    subprocess.run(['npx', '-y', '@gltf-transform/cli@4', 'meshopt', tmp, str(out)], check=True)
    print('сохранено:', out, out.stat().st_size // 1024, 'КБ')
    # превью: все машины в ряд
    for i, ob in enumerate(bpy.data.objects):
        ob.location.x = (i - 1.5) * 2.6
    bpy.ops.wm.save_as_mainfile(filepath='/tmp/cars_preview.blend')


main()
