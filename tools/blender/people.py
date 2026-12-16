"""Прохожие Astana Rush в Blender: python3 tools/blender/people.py → assets/people.glb

Один скелет (14 костей) и четыре варианта одежды поверх него:
  man    — куртка и джинсы, короткая стрижка;
  woman  — длинное пальто, волосы ниже плеч, сумка;
  youth  — худи, рюкзак, телефон в руке;
  elder  — жилетка, кепка-«аэродромка».
Части тела жёстко привязаны к костям (вес 1) — так дёшево для телефона и без «резиновых» суставов.
Анимации: walk (шаг), phone (шаг, уткнувшись в телефон), idle (стоит, дышит), offer (протягивает руки).
Материалы названы по ролям: skin, top, bottom, shoes, hair, acc — цвета подбираются в игре.

Оси: Blender Z — вверх, лицом к −Y (в glTF/игре это +Z).
"""
import math
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[2]
FPS = 24

COLORS = {'skin': (0.8, 0.6, 0.45, 1), 'top': (0.2, 0.35, 0.75, 1), 'bottom': (0.15, 0.18, 0.28, 1),
          'shoes': (0.08, 0.08, 0.09, 1), 'hair': (0.06, 0.04, 0.03, 1), 'acc': (0.55, 0.12, 0.12, 1)}
MATS = {}


def mat(role):
    if role not in MATS:
        m = bpy.data.materials.new(role)
        m.diffuse_color = COLORS[role]
        m.use_nodes = True
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = COLORS[role]
        m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.8
        MATS[role] = m
    return MATS[role]


# ---------- скелет ----------
# кость: (голова, хвост, родитель); координаты в метрах, x — вправо от зрителя, z — вверх
BONES = {
    'hips':    ((0, 0, 0.95), (0, 0, 1.08), None),
    'spine':   ((0, 0, 1.08), (0, 0, 1.3), 'hips'),
    'chest':   ((0, 0, 1.3), (0, 0, 1.47), 'spine'),
    'head':    ((0, 0, 1.5), (0, 0, 1.78), 'chest'),
    'arm.L':   ((0.2, 0, 1.43), (0.23, 0, 1.15), 'chest'),
    'fore.L':  ((0.23, 0, 1.15), (0.24, -0.01, 0.9), 'arm.L'),
    'arm.R':   ((-0.2, 0, 1.43), (-0.23, 0, 1.15), 'chest'),
    'fore.R':  ((-0.23, 0, 1.15), (-0.24, -0.01, 0.9), 'arm.R'),
    'thigh.L': ((0.1, 0, 0.93), (0.1, 0, 0.52), 'hips'),
    'shin.L':  ((0.1, 0, 0.52), (0.1, 0.01, 0.09), 'thigh.L'),
    'thigh.R': ((-0.1, 0, 0.93), (-0.1, 0, 0.52), 'hips'),
    'shin.R':  ((-0.1, 0, 0.52), (-0.1, 0.01, 0.09), 'thigh.R'),
}


def make_armature():
    arm = bpy.data.armatures.new('rig')
    ob = bpy.data.objects.new('rig', arm)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')
    for name, (h, t, parent) in BONES.items():
        b = arm.edit_bones.new(name)
        b.head, b.tail = Vector(h), Vector(t)
        b.roll = 0
        if parent:
            b.parent = arm.edit_bones[parent]
            b.use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT')
    return ob


# ---------- примитивы частей тела ----------
PARTS = []   # (объект, кость)


def finish(ob, role, bone, smooth=True):
    ob.data.materials.append(mat(role))
    if smooth:
        for p in ob.data.polygons:
            p.use_smooth = True
    PARTS.append((ob, bone))
    return ob


def limb(a, b, r1, r2, role, bone, segs=8):
    """Конус-цилиндр от точки a до точки b (сужение r1 → r2) с полусферами на концах."""
    a, b = Vector(a), Vector(b)
    d = b - a
    bm = bmesh.new()
    rings = 5
    verts = []
    # профиль: полусфера внизу (у a), прямая, полусфера вверху (у b) — как капсула с разными радиусами
    prof = []
    for i in range(3):
        t = i / 2 * math.pi / 2
        prof.append((-r1 * math.cos(t), r1 * math.sin(t), r1))      # (смещение вдоль, радиус)
    for i in range(3):
        t = i / 2 * math.pi / 2
        prof.append((d.length + r2 * math.sin(t), r2 * math.cos(t), r2))
    prof = [(-r1, 0.0001, r1)] + prof[1:] + [(d.length + r2, 0.0001, r2)]
    for along, rad, _ in prof:
        ring = []
        for k in range(segs):
            ang = 2 * math.pi * k / segs
            ring.append(bm.verts.new((rad * math.cos(ang), rad * math.sin(ang), along)))
        verts.append(ring)
    for r0, r1_ in zip(verts, verts[1:]):
        for k in range(segs):
            j = (k + 1) % segs
            bm.faces.new((r0[k], r0[j], r1_[j], r1_[k]))
    bm.faces.new(list(reversed(verts[0])))
    bm.faces.new(verts[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('limb')
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new('limb', me)
    bpy.context.collection.objects.link(ob)
    z = Vector((0, 0, 1))
    rot = z.rotation_difference(d.normalized()).to_matrix().to_4x4()
    ob.matrix_world = Matrix.Translation(a) @ rot
    return finish(ob, role, bone)


def ellipsoid(c, r, role, bone, segs=(10, 8), cut=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs[0], ring_count=segs[1], radius=1, location=c)
    ob = bpy.context.object
    ob.scale = r
    bpy.ops.object.transform_apply(scale=True)
    if cut is not None:   # оставить только верх (для волос и шапок): срезать всё ниже z = cut
        bm = bmesh.new(); bm.from_mesh(ob.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < cut - c[2]], context='VERTS')
        bm.to_mesh(ob.data); bm.free()
    return finish(ob, role, bone)


def rbox(c, s, role, bone, bevel=0.015):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c)
    ob = bpy.context.object
    ob.scale = s
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        m = ob.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = 1
        bpy.ops.object.modifier_apply(modifier='b')
    return finish(ob, role, bone, smooth=False)


def torso_loft(z0, z1, widths, depth_k, role, bone, segs=12, flare=0.0):
    """Туловище/подол: сечения-эллипсы по высоте. widths — полуширины снизу вверх."""
    n = len(widths)
    bm = bmesh.new()
    rings = []
    for i, w in enumerate(widths):
        z = z0 + (z1 - z0) * i / (n - 1)
        ring = []
        for k in range(segs):
            a = 2 * math.pi * k / segs
            ring.append(bm.verts.new((w * math.cos(a), w * depth_k * math.sin(a), z)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for k in range(segs):
            j = (k + 1) % segs
            bm.faces.new((a[k], a[j], b[j], b[k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('torso')
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('torso', me)
    bpy.context.collection.objects.link(ob)
    return finish(ob, role, bone)


# ---------- общее тело ----------
def body(v):
    """v — вариант: какие части одеты во что."""
    top, bottom = 'top', 'bottom'
    # ноги: бедро, голень, ботинок
    for s, side in ((1, 'L'), (-1, 'R')):
        x = 0.1 * s
        limb((x, 0, 0.92), (x, 0, 0.54), 0.085, 0.068, bottom, 'thigh.' + side)
        limb((x, 0, 0.52), (x, 0.005, 0.12), 0.064, 0.05, bottom, 'shin.' + side)
        rbox((x, -0.05, 0.05), (0.11, 0.26, 0.1), 'shoes', 'shin.' + side, 0.03)
        # руки: плечо, предплечье, кисть
        ax = 0.205 * s
        limb((ax, 0, 1.42), (ax + 0.025 * s, 0, 1.16), 0.062, 0.05, top, 'arm.' + side)
        limb((ax + 0.025 * s, 0, 1.15), (ax + 0.035 * s, -0.01, 0.95), 0.05, 0.04, top if v['sleeve'] == 'long' else 'skin', 'fore.' + side)
        ellipsoid((ax + 0.037 * s, -0.012, 0.88), (0.038, 0.05, 0.06), 'skin', 'fore.' + side, (8, 6))
    # таз и туловище
    torso_loft(0.88, 1.08, [0.165, 0.17, 0.16], 0.68, bottom, 'hips')
    torso_loft(1.06, 1.47, [0.16, 0.15, 0.165, 0.19, 0.2, 0.15], 0.62, top, 'chest' if False else 'spine')
    ellipsoid((0, 0, 1.42), (0.2, 0.12, 0.07), top, 'chest', (10, 6))        # плечи
    # шея и голова
    limb((0, 0, 1.45), (0, 0, 1.56), 0.05, 0.05, 'skin', 'head', 6)
    ellipsoid((0, -0.005, 1.66), (0.098, 0.11, 0.125), 'skin', 'head', (12, 9))
    ellipsoid((0, -0.105, 1.64), (0.018, 0.025, 0.03), 'skin', 'head', (6, 4))  # нос
    for s in (-1, 1):
        ellipsoid((0.1 * s, 0, 1.655), (0.018, 0.03, 0.035), 'skin', 'head', (6, 4))  # уши
        ellipsoid((0.038 * s, -0.098, 1.68), (0.013, 0.006, 0.01), 'hair', 'head', (6, 4))  # глаза


def hair_short():
    ellipsoid((0, 0.005, 1.68), (0.105, 0.118, 0.125), 'hair', 'head', (12, 8), cut=1.655)


def hair_long():
    ellipsoid((0, 0.01, 1.68), (0.11, 0.122, 0.13), 'hair', 'head', (12, 8), cut=1.64)
    rbox((0, 0.07, 1.53), (0.2, 0.08, 0.26), 'hair', 'head', 0.04)


def variant_man():
    body({'sleeve': 'long'})
    hair_short()
    rbox((0, -0.005, 1.08), (0.35, 0.25, 0.05), 'top', 'spine', 0.02)       # низ куртки
    rbox((0, -0.125, 1.28), (0.02, 0.01, 0.34), 'acc', 'spine', 0)          # молния


def variant_woman():
    body({'sleeve': 'long'})
    hair_long()
    # пальто: подол ниже колен, расклёшенный
    torso_loft(0.5, 1.08, [0.22, 0.2, 0.18, 0.17], 0.72, 'top', 'hips', 12)
    rbox((0, -0.125, 1.3), (0.06, 0.01, 0.3), 'acc', 'spine', 0)            # шарф
    # сумка на левой руке
    rbox((0.3, 0, 0.98), (0.07, 0.22, 0.18), 'acc', 'fore.L', 0.02)


def variant_youth():
    body({'sleeve': 'long'})
    hair_short()
    ellipsoid((0, 0.06, 1.5), (0.13, 0.08, 0.075), 'top', 'chest', (10, 6))   # откинутый капюшон на спине
    rbox((0, 0.16, 1.27), (0.3, 0.14, 0.36), 'acc', 'spine', 0.04)            # рюкзак
    for s in (-1, 1):
        rbox((0.13 * s, -0.02, 1.3), (0.035, 0.22, 0.32), 'acc', 'spine', 0)   # лямки
    rbox((-0.245, -0.07, 0.86), (0.012, 0.075, 0.14), 'shoes', 'fore.R', 0.004)  # телефон


def variant_elder():
    body({'sleeve': 'long'})
    hair_short()
    # кепка-«аэродромка»: широкий блин и козырёк
    ellipsoid((0, -0.01, 1.73), (0.14, 0.16, 0.05), 'acc', 'head', (12, 6), cut=1.72)
    rbox((0, -0.15, 1.725), (0.15, 0.08, 0.015), 'acc', 'head', 0.005)
    torso_loft(1.04, 1.46, [0.175, 0.17, 0.18, 0.205, 0.21], 0.66, 'acc', 'spine', 12)   # жилетка поверх
    ellipsoid((0, -0.06, 1.12), (0.16, 0.1, 0.06), 'acc', 'spine', (10, 6))   # животик


VARIANTS = {'man': variant_man, 'woman': variant_woman, 'youth': variant_youth, 'elder': variant_elder}


def build_variant(name, rig):
    PARTS.clear()
    VARIANTS[name]()
    # вершинные группы: каждая часть целиком на своей кости
    for ob, bone in PARTS:
        vg = ob.vertex_groups.new(name=bone)
        vg.add([v.index for v in ob.data.vertices], 1.0, 'REPLACE')
    bpy.ops.object.select_all(action='DESELECT')
    for ob, _ in PARTS:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = PARTS[0][0]
    bpy.ops.object.join()
    ob = bpy.context.object
    ob.name = name
    ob.data.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=0.0003)
    bpy.ops.object.mode_set(mode='OBJECT')
    ob.parent = rig
    mod = ob.modifiers.new('rig', 'ARMATURE')
    mod.object = rig
    return ob


# ---------- анимации ----------
# руки и ноги направлены вниз: положительный поворот вокруг X уводит их назад; в таблицах поз «+» — вперёд
DOWN = {'arm', 'fore', 'thigh', 'shin'}


def key(rig, action_name, frames):
    """frames: {кадр: {кость: (rx, ry, rz) в градусах}}; hips может иметь 'loc'."""
    act = bpy.data.actions.new(action_name)
    act.use_fake_user = True
    rig.animation_data_create()
    rig.animation_data.action = act
    for pb in rig.pose.bones:
        pb.rotation_mode = 'XYZ'
    for f, pose in frames.items():
        for pb in rig.pose.bones:
            r = pose.get(pb.name, (0, 0, 0))
            if pb.name.split('.')[0] in DOWN:    # у костей, смотрящих вниз, «вперёд» — это минус по X
                r = (-r[0], r[1], r[2])
            pb.rotation_euler = [math.radians(x) for x in r]
            pb.keyframe_insert('rotation_euler', frame=f)
            if pb.name == 'hips':
                pb.location = pose.get('loc', (0, 0, 0))
                pb.keyframe_insert('location', frame=f)
    # NLA-дорожка, чтобы экспорт увидел все действия
    tr = rig.animation_data.nla_tracks.new()
    tr.name = action_name
    tr.strips.new(action_name, 1, act)
    rig.animation_data.action = None
    return act


def walk_frames(phone=False):
    """Цикл шага 24 кадра (1 с). Кость ноги смотрит вниз: поворот вокруг X — мах вперёд/назад."""
    out = {}
    for f in range(0, 25, 3):
        ph = 2 * math.pi * f / 24
        s = math.sin(ph)
        leg = 26 * s
        # колено сгибается, когда нога позади и идёт вперёд
        knee_l = max(0, -math.sin(ph - 0.9)) * 45 + 5
        knee_r = max(0, math.sin(ph - 0.9)) * 45 + 5
        p = {
            'thigh.L': (leg, 0, 0), 'thigh.R': (-leg, 0, 0),
            'shin.L': (-knee_l, 0, 0), 'shin.R': (-knee_r, 0, 0),   # колено — назад
            'arm.L': (-18 * s, 0, -4), 'arm.R': (18 * s, 0, 4),
            'fore.L': (12 + 8 * max(0, -s), 0, 0), 'fore.R': (12 + 8 * max(0, s), 0, 0),
            'spine': (3, 4 * s, 0), 'chest': (0, -5 * s, 0), 'head': (0, 0, 0),
            'loc': (0, 0, 0.025 * abs(math.cos(ph))),
        }
        if phone:
            p['arm.R'] = (52, 0, 12)
            p['fore.R'] = (70, 0, -20)
            p['head'] = (18, 0, 0)
        out[f + 1] = p
    return out


def idle_frames():
    out = {}
    for f in (1, 25, 49):
        k = 1 if f == 25 else 0
        out[f] = {'arm.L': (0, 0, -5 - 2 * k), 'arm.R': (0, 0, 5 + 2 * k), 'fore.L': (8, 0, 0), 'fore.R': (8, 0, 0),
                  'spine': (2 * k, 0, 0), 'chest': (-1.5 * k, 0, 0), 'head': (2 - 3 * k, 4 * k, 0), 'loc': (0, 0, 0.004 * k)}
    return out


def offer_frames():
    """Протягивает руки вперёд — продавец отдаёт заказ."""
    out = {}
    for f in (1, 25, 49):
        k = 1 if f == 25 else 0
        out[f] = {'arm.L': (78 + 3 * k, 0, 8), 'arm.R': (78 + 3 * k, 0, -8), 'fore.L': (8, 0, 0), 'fore.R': (8, 0, 0),
                  'spine': (4, 0, 0), 'head': (6, 0, 0)}
    return out


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS
    rig = make_armature()
    meshes = [build_variant(n, rig) for n in VARIANTS]
    for m in meshes:
        tris = sum(len(p.vertices) - 2 for p in m.data.polygons)
        print(f'{m.name}: {tris} треугольников')
    key(rig, 'walk', walk_frames())
    key(rig, 'phone', walk_frames(phone=True))
    key(rig, 'idle', idle_frames())
    key(rig, 'offer', offer_frames())
    out = ROOT / 'assets' / 'people.glb'
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_yup=True, export_apply=False,
                              export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True,
                              export_skins=True, export_morph=False, export_def_bones=False)
    bpy.ops.wm.save_as_mainfile(filepath='/tmp/people_preview.blend')
    import subprocess
    tmp = '/tmp/people_q.glb'
    subprocess.run(['npx', '-y', '@gltf-transform/cli@4', 'resample', str(out), tmp], check=True)
    subprocess.run(['npx', '-y', '@gltf-transform/cli@4', 'quantize', tmp, '/tmp/people_q2.glb'], check=True)
    subprocess.run(['npx', '-y', '@gltf-transform/cli@4', 'meshopt', '/tmp/people_q2.glb', str(out)], check=True)
    print('сохранено:', out, out.stat().st_size // 1024, 'КБ')


main()
