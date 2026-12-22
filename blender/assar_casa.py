"""Grava (bake) a luz do Cycles nas texturas da casa e exporta o modelo 3D que o site mostra.

Monta a cena de blender/casa.py (sol, céu, luzes de ambiente, spots) e, para cada peça, desembrulha um UV novo
e grava a luz completa (cor + sol + céu + rebatida + emissão). Vidro e guarda-corpo não são gravados: o three.js
os desenha em tempo real. Depois exporta tudo em blender/export/casa.glb com o UV 'assado' (scripts/otimizar-3d.mjs prepara o site).

    blender -b -P blender/assar_casa.py -- [--amostras 192] [--so casa_reboco,sofa] [--continuar]
--continuar pula as peças já gravadas (PNG + escala em blender/assado/escalas.json): retoma um bake interrompido.
Saída: blender/assado/*.png, blender/export/casa.glb, img/3d/assado.json e blender/assado/ceu.png.
Depois: C:/Python311/python.exe scripts/texturas-3d.py
"""
import bpy, bmesh, math, os, sys, json
import numpy as np
from mathutils import Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *
import casa                            # monta a casa e os objetos

args, arg = casa.args, casa.arg
casa.montar_cena('frente')             # sol, céu (a câmera não é usada)
SO = args[args.index('--so') + 1].split(',') if '--so' in args else []
SAIDA = os.path.join(BL, 'assado'); os.makedirs(SAIDA, exist_ok=True)
DESTINO = os.path.join(RAIZ, 'img', '3d'); os.makedirs(DESTINO, exist_ok=True)
TEMPO_REAL = {'vidro', 'guarda_corpo'}
COM_CHANFRO = {'reboco', 'concreto', 'pedra', 'branco', 'forro'}
RES_MAT = {'casa_reboco': 4096, 'casa_parede_int': 4096, 'casa_piso': 4096, 'casa_piso2': 2048, 'casa_concreto': 4096,
           'casa_forro': 2048, 'casa_pedra': 2048, 'casa_deck': 2048, 'casa_grama': 2048, 'casa_calcada': 2048,
           'casa_branco': 2048, 'casa_ripado': 2048, 'casa_madeira': 2048, 'casa_degrau': 1024, 'casa_caixilho': 2048,
           'casa_marmore': 1024, 'casa_luz_interna': 512,
           'casa_parede_int2': 4096, 'casa_calacatta': 2048, 'casa_estofado': 2048, 'casa_carvalho': 2048, 'casa_laca': 2048,
           'casa_cerca_viva': 2048, 'casa_cortina': 2048, 'casa_marmore_greige': 1024, 'casa_pedra_branca': 1024,
           'casa_travertino': 1024, 'casa_dourado': 1024, 'casa_taupe': 1024, 'casa_tijolo': 512, 'casa_fogo': 256,
           'casa_luz_suave': 512, 'casa_vidro_fosco': 1024, 'casa_asfalto': 2048, 'casa_seixo': 1024, 'casa_terra': 1024,
           'casa_tapete': 2048, 'casa_preto': 2048, 'casa_ripado_nogueira': 2048, 'casa_porta_preta': 1024, 'casa_porta_madeira': 1024}
cena = bpy.context.scene
giro = bpy.data.objects['Giro']

# ───────── Prepara a geometria ─────────
CARTAZES = [o for o in cena.objects if o.get('sem_assar')]     # árvores 3D: só fazem sombra (o site tem as suas)
for ob in [o for o in cena.objects if o.type == 'MESH' and not o.get('sem_assar')]:
    mat = ob.data.materials[0].name if ob.data.materials else ''
    for m in list(ob.modifiers):
        if m.type == 'BEVEL' and mat not in COM_CHANFRO: ob.modifiers.remove(m)
    if ob.get('glb') and ob.name.startswith(('ipe', 'palmeira', 'arbusto', 'planta', 'estrelicia', 'vaso_jardim', 'espada', 'flores', 'orquidea')):
        ob.data = ob.data.copy(); ob.data.materials[0] = ob.data.materials[0].copy()      # folhagem: malha pesada, simplifica
        d = ob.modifiers.new('simplifica', 'DECIMATE'); d.ratio = 0.35
    elif ob.get('glb'):                                          # modelo baixado pronto (carro) pode ter vários materiais
        ob.data = ob.data.copy()
        for i, m in enumerate(ob.data.materials): ob.data.materials[i] = m.copy()
        d = ob.modifiers.new('simplifica', 'DECIMATE'); d.ratio = 0.5
    ob.name = ob.name.replace('.', '_')
dg = bpy.context.evaluated_depsgraph_get()
for ob in [o for o in cena.objects if o.type == 'MESH' and o.modifiers]:
    novo = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); ob.modifiers.clear(); ob.data = novo
bpy.context.view_layer.update()
malhas = [o for o in cena.objects if o.type == 'MESH' and not o.get('sem_assar')]
assar = [o for o in malhas if o.data.materials[0].name not in TEMPO_REAL]
if SO: assar = [o for o in assar if o.name in SO]


def resolucao(ob):
    if ob.name in RES_MAT: return RES_MAT[ob.name]
    if ob.get('glb'): return 1024 if ob.name.startswith(('carro', 'sofa', 'cama', 'ilha', 'lareira', 'guarda_roupa', 'ipe', 'palmeira')) else 512
    return 1024


def desembrulhar(ob):
    """UV novo só para a luz; nos objetos do TRELLIS o UV original continua sendo o de render (textura de cor)."""
    if not ob.get('glb'):
        while ob.data.uv_layers: ob.data.uv_layers.remove(ob.data.uv_layers[0])
    uv = ob.data.uv_layers.new(name='assado'); ob.data.uv_layers.active = uv
    if len(ob.data.uv_layers) > 1:
        next(u for u in ob.data.uv_layers if u.name != 'assado').active_render = True
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    res = resolucao(ob)
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=4 / res, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    return res


def srgb(x):
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 0), 1 / 2.4) - 0.055)


ESCALAS = os.path.join(SAIDA, 'escalas.json')
escalas = json.load(open(ESCALAS)) if '--continuar' in args and os.path.exists(ESCALAS) else {}


def gravar(ob, res):
    img = bpy.data.images.new('bake_' + ob.name, res, res, float_buffer=True, alpha=False)
    nos = []                                                     # o alvo do bake vai em todos os materiais do objeto
    for m in {m for m in ob.data.materials if m and m.use_nodes}:
        no = m.node_tree.nodes.new('ShaderNodeTexImage'); no.image = img; m.node_tree.nodes.active = no; nos.append((m.node_tree, no))
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    cena.cycles.samples = AMOSTRAS if res >= 2048 else int(AMOSTRAS * 0.75) if res >= 1024 else int(AMOSTRAS * 0.5)
    bpy.ops.object.bake(type='COMBINED', pass_filter={'EMIT', 'DIRECT', 'INDIRECT', 'DIFFUSE', 'TRANSMISSION'},
                        margin=6, margin_type='EXTEND', use_clear=True)
    px = np.empty(res * res * 4, dtype=np.float32); img.pixels.foreach_get(px)
    luz = px.reshape(-1, 4)[:, :3]
    escala = float(np.clip(np.percentile(luz.max(axis=1), 99.7) * 1.05, 0.4, 6.0))
    out = srgb(np.clip(luz / escala, 0, 1))
    escalas[ob.name] = round(escala, 4)
    final = bpy.data.images.new('png_' + ob.name, res, res, alpha=False)
    final.pixels.foreach_set(np.concatenate([out, np.ones((len(out), 1))], axis=1).astype(np.float32).ravel())
    final.filepath_raw = os.path.join(SAIDA, ob.name + '.png'); final.file_format = 'PNG'; final.save()
    bpy.data.images.remove(final)
    for nt, no in nos: nt.nodes.remove(no)
    bpy.data.images.remove(img)
    print(f'ok {ob.name} {res}px escala={escala:.3f} p50={np.percentile(luz, 50):.3f}', flush=True)


AMOSTRAS = arg('--amostras', 192)
LIMITE = arg('--limite', 0); feitas = 0
configurar_render(cena, AMOSTRAS, 64, 64)
for i, ob in enumerate(assar):
    res = desembrulhar(ob)
    if ob.name in escalas and os.path.exists(os.path.join(SAIDA, ob.name + '.png')):
        print(f'{i + 1}/{len(assar)} {ob.name} já gravada', flush=True); continue
    gravar(ob, res)
    with open(ESCALAS, 'w') as fp: json.dump(escalas, fp)
    print(f'{i + 1}/{len(assar)}', flush=True)
    feitas += 1
    if LIMITE and feitas >= LIMITE and i + 1 < len(assar):    # --limite N: sai com código 3 para outro processo continuar
        os._exit(3)
arquivo = os.path.join(DESTINO, 'assado.json')
if SO and os.path.exists(arquivo):
    escalas = {**json.load(open(arquivo)).get('escalas', {}), **escalas}

# ───────── Exporta ─────────
for ob in CARTAZES: bpy.data.objects.remove(ob)
for ob in malhas:
    mw = ob.matrix_world.copy(); ob.parent = None
    ob.data.transform(mw); ob.matrix_world = Matrix()
marcador = bpy.data.materials.new('assado')
for ob in [o for o in cena.objects if o.type == 'MESH']:
    if ob.data.materials[0].name in TEMPO_REAL: continue
    for uv in [u for u in ob.data.uv_layers if u.name != 'assado']: ob.data.uv_layers.remove(uv)
    ob.data.materials.clear(); ob.data.materials.append(marcador)
    ob.data.polygons.foreach_set('material_index', [0] * len(ob.data.polygons))   # vários materiais viram um só (uma malha no site)
bpy.ops.object.select_all(action='DESELECT')
for ob in cena.objects: ob.select_set(ob.type == 'MESH')
os.makedirs(os.path.join(RAIZ, 'blender', 'export'), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(RAIZ, 'blender', 'export', 'casa.glb'), export_format='GLB', use_selection=True,
                          export_texcoords=True, export_normals=False, export_materials='EXPORT', export_image_format='NONE',
                          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
                          export_draco_texcoord_quantization=14, export_yup=True)
with open(arquivo, 'w') as fp:
    arvores3d = [[v, x, y, h, e, 0] for v, x, y, h, e in casa.ARVORES3D] + [[v, x, y, h, e, 1] for v, x, y, h, e in casa.ENTORNO3D]
    json.dump({'escalas': escalas, 'sol': list(casa.SOL), 'arvores3d': arvores3d}, fp, separators=(',', ':'))   # último: some na órbita
print('ok casa.glb', len(malhas), 'pecas', flush=True)

# ───────── Céu dos reflexos (panorama equirretangular) ─────────
for ob in cena.objects: ob.hide_render = ob.type == 'MESH'
dados = bpy.data.cameras.new('Pano'); dados.type = 'PANO'
try: dados.panorama_type = 'EQUIRECTANGULAR'
except (AttributeError, TypeError): dados.cycles.panorama_type = 'EQUIRECTANGULAR'
pano = bpy.data.objects.new('Pano', dados); cena.collection.objects.link(pano)
pano.location = (7, -20, 15); pano.rotation_euler = (math.pi / 2, 0, -math.pi / 2)
cena.camera = pano; cena.render.film_transparent = False
cena.render.resolution_x, cena.render.resolution_y = 1024, 512; cena.cycles.samples = 32
cena.render.image_settings.color_mode = 'RGB'
cena.render.filepath = os.path.join(SAIDA, 'ceu.png')
bpy.ops.render.render(write_still=True)
print('ok ceu', flush=True)
