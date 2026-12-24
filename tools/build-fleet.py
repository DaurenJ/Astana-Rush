"""Usage from repo root: python tools/build-fleet.py path/to/Mobile
Input is the five-node, indexed, vertex-coloured GLB from the approved fleet.
The .bin extension prevents hosts treating gzip as HTTP content encoding.
"""
from pathlib import Path
import gzip, json, struct, sys, subprocess

directory = Path('assets/fleet45')
directory.mkdir(parents=True, exist_ok=True)
output = dict(asset=dict(version="2.0"), scenes=[dict(nodes=[])], scene=0,
              meshes=[], nodes=[], accessors=[], bufferViews=[],
              materials=[dict(doubleSided=True, pbrMetallicRoughness=dict(
                  metallicFactor=0.18, roughnessFactor=0.37))])
binary = bytearray()

def attribute(values, fmt, kind, dtype, **extra):
    start = len(binary)
    for item in values:
        binary.extend(struct.pack('<'+fmt, *item))
    i = len(output['accessors'])
    output['bufferViews'].append(dict(buffer=0, byteOffset=start, byteLength=len(binary)-start))
    binary.extend(bytes(-len(binary) % 4))
    output['accessors'].append(dict(bufferView=i, count=len(values), componentType=dtype, type=kind, **extra))
    return i

def reduce_model(path):
    raw = path.read_bytes()
    size = struct.unpack_from('<I',raw,12)[0]
    doc = json.loads(raw[20:20+size])
    def read(index, fmt):
        acc = doc['accessors'][index]
        view = doc['bufferViews'][acc['bufferView']]
        start = size+28+view.get('byteOffset',0)+acc.get('byteOffset',0)
        assert 'byteStride' not in view and view['byteLength']==acc['count']*struct.calcsize('<'+fmt)
        return list(struct.iter_unpack('<'+fmt,raw[start:start+view['byteLength']]))
    vertices, faces, colors, keys = [], [], [], {}
    # Weld vertices within a 13 cm cell, retaining material boundaries.
    for node in doc['nodes']:
        part = doc['meshes'][node['mesh']]['primitives'][0]
        a = part['attributes']
        coords = read(a['POSITION'],'3f')
        rgba = read(a['COLOR_0'],'4B')
        remap = []
        for point,color in zip(coords,rgba):
            pos = tuple(x+y for x,y in zip(point,node['translation']))
            key = tuple(round(x/.13) for x in pos)+color
            if key not in keys:
                keys[key] = len(vertices)
                vertices.append(pos)
                colors.append(color)
            remap.append(keys[key])
        ids = [remap[i] for i, in read(part['indices'],'H')]
        for i in range(0,len(ids),3):
            face = ids[i:i+3]
            if len(set(face))==3:
                faces.append(tuple(face))
    pos = attribute(vertices,'3f','VEC3',5126,min=list(map(min,zip(*vertices))),max=list(map(max,zip(*vertices))))
    color = attribute(colors,'4B','VEC4',5121,normalized=True)
    ix = attribute([(i,) for face in faces for i in face],'H','SCALAR',5123)
    prim = dict(attributes=dict(POSITION=pos,COLOR_0=color),indices=ix,material=0)
    output['scenes'][0]['nodes'].append(len(output['nodes']))
    output['nodes'].append(dict(name=path.stem,mesh=len(output['meshes'])))
    output['meshes'].append(dict(primitives=[prim]))
    (directory/(path.name+'.bin')).write_bytes(subprocess.check_output(["gzip","-n9c"],input=raw))
    print(path.stem,len(faces))

for path in sorted(Path(sys.argv[1]).glob('*.glb')):
    reduce_model(path)
output['buffers']=[dict(byteLength=len(binary))]
data=json.dumps(output,separators=(',',':')).encode()
data+=b' '*(-len(data)%4)
glb=struct.pack('<4s4I',b'glTF',2,len(data)+len(binary)+28,len(data),0x4e4f534a)+data
glb+=struct.pack('<II',len(binary),0x004e4942)+binary
(directory/'distant.glb.bin').write_bytes(gzip.compress(glb,mtime=0))
