"""Деревья Astana Rush в Blender: python3 tools/blender/trees.py → assets/trees.glb

Шесть пород, что растут на улицах Астаны, по три варианта каждой:
  birch (берёза), elm (вяз), spruce (голубая ель), pine (сосна), poplar (тополь), linden (липа).
Ствол с ветвями, объёмная крона из десятков «облачков» листвы. В вершинах крон записана
затенённость (тень внутри и снизу кроны, свет сверху) — в игре цвет листвы умножается на неё,
поэтому зимой крону можно перекрасить, не теряя объёма.
Материалы названы как в src/trees.js (birchLeaf, elmTrunk …) — игра подставляет свои.
"""
import math
import random
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector, noise

ROOT = Path(__file__).resolve().parents[2]
MATS = {}


def mat(name, col):
    if name not in MATS:
        m = bpy.data.materials.new(name)
        m.diffuse_color = col
        MATS[name] = m
    return MATS[name]


class Tree:
    """Накопитель геометрии одного дерева: отдельные bmesh на каждый материал."""

    def __init__(self, name, bark, leaf):
        self.name, self.bark, self.leaf = name, bark, leaf
        self.bm = {bark: bmesh.new(), leaf: bmesh.new()}
        self.blobs = []           # (центр, радиус) облачков — для затенения

    def branch(self, a, b, r1, r2, segs=7, bark=None):
        """Сужающаяся ветка от a до b, с UV для текстуры коры."""
        bm = self.bm[bark or self.bark]
        a, b = Vector(a), Vector(b)
        d = b - a
        z = d.normalized()
        x = z.orthogonal().normalized()
        y = z.cross(x)
        rings = []
        uv = bm.loops.layers.uv.verify()
        n = max(2, int(d.length / 0.6) + 1)
        for i in range(n + 1):
            t = i / n
            c = a + d * t
            r = r1 + (r2 - r1) * t
            rings.append([bm.verts.new(c + (x * math.cos(2 * math.pi * k / segs) + y * math.sin(2 * math.pi * k / segs)) * r) for k in range(segs)])
        for i, (r0, r1_) in enumerate(zip(rings, rings[1:])):
            for k in range(segs):
                j = (k + 1) % segs
                f = bm.faces.new((r0[k], r0[j], r1_[j], r1_[k]))
                us = (k / segs, (k + 1) / segs)
                vs = (i * d.length / n / 2, (i + 1) * d.length / n / 2)
                for loop, (u, v) in zip(f.loops, ((us[0], vs[0]), (us[1], vs[0]), (us[1], vs[1]), (us[0], vs[1]))):
                    loop[uv].uv = (u, v)
        return b

    def blob(self, c, r, squash=(1, 1, 1), detail=2, rough=0.22):
        """Облачко листвы: икосфера, «помятая» шумом — неровный, живой край."""
        bm = self.bm[self.leaf]
        c = Vector(c)
        ret = bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=r)
        seed = Vector((random.random() * 50, random.random() * 50, random.random() * 50))
        for v in ret['verts']:
            n = v.co.normalized()
            k = 1 + rough * noise.noise(n * 2.3 + seed)
            v.co = Vector((v.co.x * squash[0], v.co.y * squash[1], v.co.z * squash[2])) * k + c
        self.blobs.append((c, r * max(squash)))

    def cone_tier(self, y, r, h, n=11, droop=0.25):
        """Ярус ели: зубчатый конус с опущенными концами лап."""
        bm = self.bm[self.leaf]
        top = bm.verts.new((0, 0, y + h))
        ring = []
        for k in range(n * 2):
            a = math.pi * k / n + random.uniform(-0.08, 0.08)
            rr = r * (1.0 if k % 2 == 0 else 0.62) * random.uniform(0.9, 1.08)
            dz = -droop * (rr / r) if k % 2 == 0 else 0.05
            ring.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), y + dz)))
        inner = bm.verts.new((0, 0, y + h * 0.15))
        for k in range(n * 2):
            j = (k + 1) % (n * 2)
            bm.faces.new((ring[k], ring[j], top))
            bm.faces.new((ring[j], ring[k], inner))
        self.blobs.append((Vector((0, 0, y + h * 0.4)), r))

    def build(self):
        ob_parts = []
        for name, bm in self.bm.items():
            if not bm.verts:
                continue
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            me = bpy.data.meshes.new(self.name + '_' + name)
            bm.to_mesh(me)
            bm.free()
            me.materials.append(MATS[name])
            ob = bpy.data.objects.new(self.name + '_' + name, me)
            bpy.context.collection.objects.link(ob)
            if name == self.leaf:
                self.shade(me)
            for p in me.polygons:
                p.use_smooth = True                   # грани листвы — в игре (flatShading), так файл легче
            ob_parts.append(ob)
        bpy.ops.object.select_all(action='DESELECT')
        for o in ob_parts:
            o.select_set(True)
        bpy.context.view_layer.objects.active = ob_parts[0]
        bpy.ops.object.join()
        ob = bpy.context.object
        ob.name = self.name
        return ob

    def shade(self, me):
        """Затенённость в цвет вершин: глубже в кроне и ниже — темнее, сверху — светлее."""
        lo = min(c.z - r for c, r in self.blobs)
        hi = max(c.z + r for c, r in self.blobs)
        cx = sum((c for c, _ in self.blobs), Vector()) / len(self.blobs)
        R = max((Vector((c.x, c.y, 0)) - Vector((cx.x, cx.y, 0))).length + r for c, r in self.blobs)
        attr = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        for i, v in enumerate(me.vertices):
            h = (v.co.z - lo) / max(0.01, hi - lo)
            out = (Vector((v.co.x, v.co.y, 0)) - Vector((cx.x, cx.y, 0))).length / max(0.01, R)
            up = max(0.0, v.normal.z)
            s = 0.42 + 0.33 * h + 0.25 * min(1, out) + 0.12 * up
            s = max(0.35, min(1.15, s))
            attr.data[i].color = (s, s, s, 1)


rnd = random.uniform


def birch(i):
    t = Tree(f'birch_{i}', 'birch', 'birchLeaf')
    h = rnd(5.0, 6.2)
    lean = Vector((rnd(-0.25, 0.25), rnd(-0.25, 0.25), 0))
    top = t.branch((0, 0, 0), Vector((0, 0, h)) + lean, 0.13, 0.04)
    # тонкие ветки вверх-наружу и плакучие пряди листвы
    for k in range(7):
        y = rnd(2.0, h - 0.6)
        a = rnd(0, 2 * math.pi)
        base = Vector((0, 0, y)) + lean * (y / h)
        tip = base + Vector((math.cos(a) * rnd(0.8, 1.3), math.sin(a) * rnd(0.8, 1.3), rnd(0.4, 0.9)))
        t.branch(base, tip, 0.04, 0.015, 5)
        for j in range(2):
            t.blob(tip + Vector((rnd(-0.2, 0.2), rnd(-0.2, 0.2), -0.25 - j * 0.5)), rnd(0.42, 0.58), (1, 1, 1.5), 2, 0.3)
    t.blob(top + Vector((0, 0, -0.1)), 0.6, (1, 1, 1.5), 2, 0.3)
    return t


def elm(i):
    t = Tree(f'elm_{i}', 'elmTrunk', 'elmLeaf')
    fork = Vector((rnd(-0.1, 0.1), rnd(-0.1, 0.1), 2.0))
    t.branch((0, 0, 0), fork, 0.2, 0.15)
    for k in range(4):
        a = 2 * math.pi * k / 4 + rnd(-0.4, 0.4)
        tip = fork + Vector((math.cos(a) * 1.0, math.sin(a) * 1.0, rnd(1.0, 1.5)))
        t.branch(fork, tip, 0.12, 0.05, 6)
    # плотная округлая крона: много облачков по полусфере
    for k in range(16):
        a = rnd(0, 2 * math.pi)
        el = rnd(0.1, 1.2)
        r = 1.5
        c = Vector((math.cos(a) * math.cos(el) * r, math.sin(a) * math.cos(el) * r, 3.4 + math.sin(el) * r * 0.85))
        t.blob(c, rnd(0.6, 0.85), (1, 1, 0.85), 2)
    t.blob((0, 0, 3.6), 1.2, (1, 1, 0.85), 2)
    return t


def spruce(i):
    t = Tree(f'spruce_{i}', 'spruceTrunk', 'spruce')
    h = rnd(4.4, 5.6)
    t.branch((0, 0, 0), (0, 0, h * 0.9), 0.13, 0.03)
    n = 6
    for k in range(n):
        f = k / (n - 1)
        r = 1.45 * (1 - f) + 0.25
        y = 0.55 + f * (h - 1.3)
        t.cone_tier(y, r, h * 0.3 * (1 - f * 0.4), 11, 0.3 * (1 - f))
    t.blob((0, 0, h - 0.15), 0.12, (1, 1, 3), 0, 0)
    return t


def pine(i):
    t = Tree(f'pine_{i}', 'pineTrunk', 'pine')
    h = rnd(6.2, 7.6)
    bend = Vector((rnd(-0.4, 0.4), rnd(-0.4, 0.4), 0))
    mid = t.branch((0, 0, 0), Vector((0, 0, h * 0.55)) + bend * 0.4, 0.18, 0.12)
    top = t.branch(mid, Vector((0, 0, h)) + bend, 0.12, 0.05)
    # «шапки» хвои на изогнутых ветках — плоские, широкие
    for k in range(5):
        a = rnd(0, 2 * math.pi)
        y = rnd(h * 0.68, h - 0.3)
        base = Vector((0, 0, y)) + bend * (y / h)
        tip = base + Vector((math.cos(a) * rnd(0.9, 1.4), math.sin(a) * rnd(0.9, 1.4), rnd(0.2, 0.5)))
        t.branch(base, tip, 0.06, 0.03, 5)
        t.blob(tip + Vector((0, 0, 0.15)), rnd(0.55, 0.75), (1.35, 1.35, 0.5), 2, 0.3)
    t.blob(top + Vector((0, 0, 0.15)), 0.85, (1.35, 1.35, 0.55), 2, 0.3)
    return t


def poplar(i):
    t = Tree(f'poplar_{i}', 'poplarTrunk', 'poplar')
    h = rnd(7.5, 9.0)
    t.branch((0, 0, 0), (0, 0, h * 0.8), 0.17, 0.05)
    # узкая колонна: облачки вдоль ствола, уже к верху
    n = 12
    for k in range(n):
        f = k / (n - 1)
        y = 1.6 + f * (h - 1.8)
        r = 0.95 * (1 - f * 0.55)
        a = rnd(0, 2 * math.pi)
        t.blob((math.cos(a) * 0.25, math.sin(a) * 0.25, y), r * rnd(0.85, 1.1), (1, 1, 1.4), 2, 0.25)
    return t


def linden(i):
    t = Tree(f'linden_{i}', 'lindenTrunk', 'linden')
    fork = Vector((0, 0, 2.1))
    t.branch((0, 0, 0), fork, 0.18, 0.14)
    for k in range(3):
        a = 2 * math.pi * k / 3 + rnd(-0.3, 0.3)
        t.branch(fork, fork + Vector((math.cos(a) * 0.7, math.sin(a) * 0.7, 1.2)), 0.1, 0.05, 6)
    # правильная яйцевидная крона
    for k in range(14):
        a = 2 * math.pi * k / 14
        for ring, (el, rr) in enumerate(((0.0, 1.35), (0.75, 1.0))):
            if ring == 1 and k % 2:
                continue
            c = Vector((math.cos(a) * math.cos(el) * rr, math.sin(a) * math.cos(el) * rr, 3.3 + math.sin(el) * 1.4 + (ring * 0.2)))
            t.blob(c, rnd(0.62, 0.8), (1, 1, 1), 2)
    t.blob((0, 0, 4.4), 0.9, (1, 1, 1), 2)
    t.blob((0, 0, 3.3), 1.25, (1, 1, 1.1), 2)
    return t


SPECIES = {'birch': birch, 'elm': elm, 'spruce': spruce, 'pine': pine, 'poplar': poplar, 'linden': linden}
COLS = {'birch': (0.9, 0.9, 0.88, 1), 'birchLeaf': (0.55, 0.76, 0.32, 1), 'elmTrunk': (0.37, 0.29, 0.23, 1), 'elmLeaf': (0.25, 0.5, 0.21, 1),
        'spruceTrunk': (0.29, 0.2, 0.15, 1), 'spruce': (0.37, 0.56, 0.53, 1), 'pineTrunk': (0.63, 0.38, 0.23, 1), 'pine': (0.18, 0.37, 0.23, 1),
        'poplarTrunk': (0.54, 0.5, 0.44, 1), 'poplar': (0.36, 0.6, 0.24, 1), 'lindenTrunk': (0.42, 0.34, 0.27, 1), 'linden': (0.42, 0.67, 0.25, 1)}


def main():
    random.seed(7)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for n, c in COLS.items():
        mat(n, c)
    objs = []
    for sp, fn in SPECIES.items():
        for i in range(3):
            ob = fn(i).build()
            objs.append(ob)
            tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
            print(f'{ob.name}: {tris} треугольников')
    out = ROOT / 'assets' / 'trees.glb'
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_yup=True, export_apply=True,
                              export_vertex_color='ACTIVE', export_animations=False)
    # превью: все в ряд
    for k, ob in enumerate(objs):
        ob.location.x = (k % 6) * 4.0 - 10
        ob.location.y = (k // 6) * 4.0
    bpy.ops.wm.save_as_mainfile(filepath='/tmp/trees_preview.blend')
    import subprocess
    subprocess.run(['npx', '-y', '@gltf-transform/cli@4', 'quantize', str(out), '/tmp/trees_q.glb'], check=True)
    subprocess.run(['npx', '-y', '@gltf-transform/cli@4', 'meshopt', '/tmp/trees_q.glb', str(out)], check=True)
    print('сохранено:', out, out.stat().st_size // 1024, 'КБ')


main()
