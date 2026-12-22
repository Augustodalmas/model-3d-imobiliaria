"""Teste de bake em um objeto TRELLIS: qual UV o bake usa e por que sai preto."""
import bpy, math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *
import casa
casa.montar_cena('frente')
cena = bpy.context.scene
nome = casa.arg('--obj', 'sofa'); modo = casa.arg('--modo', 'render_assado')
ob = bpy.data.objects[nome]
print('UVs:', [(u.name, u.active, u.active_render) for u in ob.data.uv_layers], 'materiais:', [m.name for m in ob.data.materials])
mat = ob.data.materials[0]
print('nós:', [(n.type, n.name) for n in mat.node_tree.nodes])
bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
print('modificadores', [m.type for m in ob.modifiers], 'nome', ob.name)
print('base color ligada:', bsdf.inputs['Base Color'].is_linked, 'transmission', bsdf.inputs['Transmission Weight'].default_value, 'alpha', bsdf.inputs['Alpha'].default_value, 'blend', getattr(mat, 'blend_method', None))
bpy.context.view_layer.update()
uv = ob.data.uv_layers.new(name='assado')
_o = [u for u in ob.data.uv_layers if u.name != 'assado']
orig = _o[0] if _o else uv
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
ob.data.uv_layers.active = uv
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.01, scale_to_bounds=True)
bpy.ops.object.mode_set(mode='OBJECT')
if modo == 'render_assado': uv.active_render = True
elif modo == 'render_orig': orig.active_render = True
co = np.empty(len(uv.data) * 2, dtype=np.float32); uv.data.foreach_get('uv', co)
print('UV assado: n=', len(uv.data), 'min', co.min(), 'max', co.max(), 'faces', len(ob.data.polygons), 'verts', len(ob.data.vertices))
o2 = np.empty(len(orig.data) * 2, dtype=np.float32); orig.data.foreach_get('uv', o2)
print('UV orig: min', o2.min(), 'max', o2.max())
print('obj: hide_render', ob.hide_render, 'pos', tuple(ob.location), 'dim', tuple(ob.dimensions), 'parent', ob.parent)
v = casa.arg('--var', '')
if v == 'novo':          # material simples no lugar do do GLB
    m2 = liso('teste_simples', (0.8, 0.2, 0.2)); ob.data.materials[0] = m2; mat = m2
elif v == 'uvnode':
    nt0 = mat.node_tree
    img0 = next(n for n in nt0.nodes if n.type == 'TEX_IMAGE')
    um = nt0.nodes.new('ShaderNodeUVMap'); um.uv_map = 'UVMap'
    nt0.links.new(um.outputs['UV'], img0.inputs['Vector']); print('uvnode ligado')
elif v == 'trocaimg':
    img0 = next(n for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE')
    img0.image = bpy.data.images.load(os.path.join(MODELOS, 'sofa.png'))
    print('imagem trocada', img0.image.size[:], img0.image.packed_file)
elif v == 'info':
    img0 = next(n for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE')
    im = img0.image
    print('INFO imagem', im.name, im.size[:], 'packed', bool(im.packed_file), 'cs', im.colorspace_settings.name, 'alpha', im.alpha_mode, 'source', im.source, 'ext', img0.extension, 'interp', img0.interpolation)
    print('INFO links', [(l.from_node.name, l.from_socket.name, l.to_node.name, l.to_socket.name) for l in mat.node_tree.links])
elif v == 'alpha':
    img0 = next(n for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE')
    im = img0.image
    q = np.empty(im.size[0] * im.size[1] * 4, dtype=np.float32); im.pixels.foreach_get(q); q = q.reshape(-1, 4)
    print('ALFA media', q[:, 3].mean(), 'min', q[:, 3].min(), 'RGB media', q[:, :3].mean(), 'px alfa>0.5', (q[:, 3] > 0.5).mean())
    im.alpha_mode = 'NONE'
elif v == 'alfa_ch':
    img0 = next(n for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE')
    img0.image.alpha_mode = 'CHANNEL_PACKED'
elif v in ('refaz', 'refaz_arquivo'):
    img0 = next(n for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE')
    im = img0.image if v == 'refaz' else bpy.data.images.load(os.path.join(MODELOS, 'sofa.png'))
    m2 = bpy.data.materials.new('refeito'); m2.use_nodes = True
    t = m2.node_tree; b2 = t.nodes['Principled BSDF']
    tx = t.nodes.new('ShaderNodeTexImage'); tx.image = im
    t.links.new(tx.outputs['Color'], b2.inputs['Base Color'])
    ob.data.materials[0] = m2; mat = m2
    print('material refeito, imagem', im.name, im.size[:])
elif v == 'valores':
    for k in ('Metallic', 'Roughness', 'Alpha', 'Transmission Weight', 'Emission Strength', 'Coat Weight', 'Sheen Weight', 'Specular IOR Level', 'IOR'):
        if k in bsdf.inputs: print('VAL', k, bsdf.inputs[k].default_value)
    print('VAL emissao cor', tuple(bsdf.inputs['Emission Color'].default_value))
elif v == 'opaco':
    for attr in ('blend_method', 'surface_render_method'):
        try: setattr(mat, attr, 'OPAQUE' if attr == 'blend_method' else 'DITHERED'); print('set', attr)
        except Exception as e: print('sem', attr, e)
elif v == 'sem_cores_vert':
    print('atributos', [a.name for a in ob.data.attributes])
configurar_render(cena, 16, 64, 64)
res = 256
img = bpy.data.images.new('b', res, res, float_buffer=True, alpha=False)
nt = mat.node_tree; no = nt.nodes.new('ShaderNodeTexImage'); no.image = img
if v == 'sel':
    for n in nt.nodes: n.select = False
    no.select = True
nt.nodes.active = no
print('ativo:', nt.nodes.active.name, 'imagem', nt.nodes.active.image.name, [(n.name, n.select) for n in nt.nodes])
orig_img = [n.image for n in nt.nodes if n.type == 'TEX_IMAGE' and n is not no]
tipo = casa.arg('--tipo', 'COMBINED')
if tipo == 'COMBINED': bpy.ops.object.bake(type='COMBINED', pass_filter={'EMIT', 'DIRECT', 'INDIRECT', 'DIFFUSE'}, margin=6, margin_type='EXTEND', use_clear=True)
elif tipo == 'COLOR': bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, margin=6, margin_type='EXTEND', use_clear=True)
elif tipo == 'EMIT': bpy.ops.object.bake(type='EMIT', margin=6, margin_type='EXTEND', use_clear=True)
elif tipo == 'DIRETO': bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=6, margin_type='EXTEND', use_clear=True)
px = np.empty(res * res * 4, dtype=np.float32); img.pixels.foreach_get(px)
for oi in orig_img:
    q = np.empty(oi.size[0] * oi.size[1] * 4, dtype=np.float32); oi.pixels.foreach_get(q); print('imagem original', oi.name, oi.size[:], 'media', q.reshape(-1, 4)[:, :3].mean())
print('RESULTADO', tipo, modo, 'media', px.reshape(-1, 4)[:, :3].mean(), 'max', px.max())
