"""Converte o carro baixado do Sketchfab (modelos/_carro_novo/scene.gltf, "2015 Hyundai Tucson" por razor24, CC-BY-4.0)
para modelos/carro.glb: lataria branco perolado (foto da fachada), vidro escuro opaco (a luz gravada não atravessa vidro),
frente virada para +Y do Blender (para dentro da garagem, traseira para a rua, como na foto).
    blender -b -P blender/converter_carro.py
"""
import bpy, os, math
from mathutils import Vector, Matrix
BL = os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(BL, 'modelos', '_carro_novo', 'scene.gltf'))
CORES = {'varnish': (0.86, 0.86, 0.84), 'glass': (0.035, 0.04, 0.045), 'mirror_left': (0.6, 0.6, 0.6), 'mirror_right': (0.6, 0.6, 0.6)}
for m in bpy.data.materials:
    b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m.use_nodes else None
    if not b: continue
    if m.name in CORES: b.inputs['Base Color'].default_value = (*CORES[m.name], 1)
    b.inputs['Alpha'].default_value = 1.0
    m.blend_method = 'OPAQUE' if hasattr(m, 'blend_method') else None
    if m.name == 'glass': b.inputs['Roughness'].default_value = 0.1
for o in [o for o in bpy.data.objects if o.type == 'MESH' and ('backlights_glass' in o.name or 'frontlights_glass' in o.name)]:
    bpy.data.objects.remove(o)                      # capa dos faróis e lanternas: opaca esconderia o vermelho e o farol
malhas = [o for o in bpy.data.objects if o.type == 'MESH']
def centro(nome):
    pts = [o.matrix_world @ v.co for o in malhas for p in o.data.polygons if o.data.materials and o.data.materials[p.material_index] and o.data.materials[p.material_index].name == nome for v in [o.data.vertices[i] for i in p.vertices]]
    return sum(pts, Vector()) / len(pts)
frente = centro('front_lamps') - centro('brakelights_red'); frente.z = 0
ang = math.atan2(frente.x, frente.y)                 # quanto girar para a frente apontar para +Y
print('frente', [round(c, 2) for c in frente], 'giro', round(math.degrees(ang), 1))
for o in malhas: o.select_set(True)
bpy.context.view_layer.objects.active = malhas[0]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
R = Matrix.Rotation(ang, 4, 'Z')
for o in malhas: o.data.transform(R)
pts = [v.co for o in malhas for v in o.data.vertices]
print('dim', [round(max(p[i] for p in pts) - min(p[i] for p in pts), 2) for i in range(3)])
bpy.ops.export_scene.gltf(filepath=os.path.join(BL, 'modelos', 'carro.glb'), export_format='GLB', use_selection=False)
print('ok carro.glb')
