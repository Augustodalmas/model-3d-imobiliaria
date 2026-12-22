"""Impressão digital da geometria de cada peça (para regravar só o que mudou).
    blender -b -P geometria_hash.py -- saida.json
"""
import bpy, os, sys, json, hashlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
saida = sys.argv[sys.argv.index('--') + 1]
sys.argv = [sys.argv[0], '--']
import casa
casa.montar_cena('frente')
dg = bpy.context.evaluated_depsgraph_get()
res = {}
for o in bpy.context.scene.objects:
    if o.type != 'MESH' or o.get('sem_assar'): continue
    me = o.evaluated_get(dg).to_mesh()
    mw = o.matrix_world
    h = hashlib.md5()
    for v in me.vertices:
        p = mw @ v.co; h.update(f'{p.x:.3f},{p.y:.3f},{p.z:.3f};'.encode())
    h.update(','.join(m.name if m else '' for m in o.data.materials).encode())
    for m in o.data.materials:
        if m and m.node_tree:
            for n in m.node_tree.nodes:
                if n.type == 'BSDF_PRINCIPLED':
                    h.update(str([tuple(round(c, 3) for c in n.inputs['Base Color'].default_value)]).encode())
    res[o.name] = h.hexdigest()
    o.evaluated_get(dg).to_mesh_clear()
json.dump(res, open(saida, 'w'), indent=0)
print('hashes', len(res))
