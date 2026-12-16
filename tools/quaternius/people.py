"""Горожане Quaternius (Ultimate Animated Character Pack, CC0) → assets/people/*.glb
python3 tools/quaternius/people.py <папка Blends> <папка вывода>
Оставляет только нужные анимации (Idle, Walk, Walk_Carry, SitDown), упрощает сетку вдвое
(вершинные веса сохраняются), экспортирует GLB. Потом — сжатие meshopt (npx gltf-transform).
"""
import sys
from pathlib import Path
import bpy

SRC, OUT = Path(sys.argv[-2]), Path(sys.argv[-1])
NAMES = ['Casual_Male', 'Casual2_Male', 'Casual3_Male', 'Casual_Bald', 'Casual_Female', 'Casual2_Female',
         'Casual3_Female', 'Doctor_Female_Old', 'Chef_Male', 'Chef_Female']
KEEP = {'Idle', 'Walk', 'Walk_Carry', 'SitDown'}
OUT.mkdir(parents=True, exist_ok=True)
for n in NAMES:
    f = SRC / f'{n}.blend'
    if not f.exists():
        print('нет', f); continue
    bpy.ops.wm.open_mainfile(filepath=str(f))
    for a in list(bpy.data.actions):
        if a.name not in KEEP:
            bpy.data.actions.remove(a)
        else:
            a.use_fake_user = True
    for o in bpy.data.objects:
        if o.type == 'MESH':
            m = o.modifiers.new('dec', 'DECIMATE'); m.ratio = 0.5
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.modifier_apply(modifier='dec')
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
    out = OUT / f'{n}.glb'
    bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_animations=True,
                              export_animation_mode='ACTIONS', export_skins=True, export_morph=False)
    print(n, tris, 'треугольников →', out.stat().st_size // 1024, 'КБ')
