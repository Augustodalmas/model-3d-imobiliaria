"""Árvores 3D do Poly Haven (CC0, polyhaven.com) para o bake da casa e para o site.

    blender -b -P blender/arvores3d.py -- [--amostras 256] [--previa]

Para cada variante: pega o LOD indicado do .blend em blender/modelos/poly_haven/<modelo>/, põe as texturas do glTF
(cor + recorte das folhas), reduz os triângulos, gira (a luz gravada depende do lado em que o sol bate) e grava a
luz do céu e do sol de casa.py nas cores dos vértices (bake DIFFUSE sem a cor; no site cor = textura × vértice × k).
Saída: blender/export/arvores3d.glb (todas as variantes, na origem; scripts/otimizar-3d.mjs prepara o site) e img/3d/arvores3d.json (escala da luz e altura).
As posições ficam em casa.ARVORES3D: casa.py põe as árvores na cena (só fazem sombra no bake) e assar_casa.py
passa a lista para o site em assado.json.
--previa: renderiza blender/render/arvores3d.png com todas lado a lado (conferência).
"""
import bpy, bmesh, math, os, sys, json
import numpy as np
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
PH = os.path.join(MODELOS, 'poly_haven')
SOL = (-0.75, -0.6, 0.43)                    # o mesmo de casa.py
# variante: (modelo, objeto no .blend, teto de triângulos, giro em graus). Outra silhueta da mesma variante sai de graça
# espelhando no plano vertical que contém o sol (o lado iluminado não muda): casa.py e o site fazem isso por árvore.
VARIANTES = {
    'jacaranda': ('jacaranda_tree', 'jacaranda_tree_LOD1', 220000, 0),
    'oliveira': ('island_tree_01', 'island_tree_01_LOD1', 100000, 0),
    'retorcida': ('island_tree_02', 'island_tree_02_LOD1', 90000, 0),
    'copa': ('tree_small_02', 'tree_small_02_LOD1', 100000, 0),
    # _l: as mesmas, mais leves, para o entorno (de longe a poda não aparece; a jacarandá leve ficava rala demais)
    'oliveira_l': ('island_tree_01', 'island_tree_01_LOD1', 35000, 0),
    'retorcida_l': ('island_tree_02', 'island_tree_02_LOD1', 35000, 0),
    'copa_l': ('tree_small_02', 'tree_small_02_LOD1', 35000, 0),
    'moita_g': ('searsia_burchellii', 'searsia_burchellii_large_LOD2', 40000, 0),
    'moita_m': ('searsia_burchellii', 'searsia_burchellii_medium_LOD2', 30000, 100),
    'arbusto_a': ('searsia_lucida', 'searsia_lucida_a_LOD2', 20000, 0),
    'arbusto_b': ('searsia_lucida', 'searsia_lucida_b_LOD2', 20000, 140),
}

cena = limpar_cena()
TEX = os.path.join(MODELOS, 'poly_haven', '_rgba'); os.makedirs(TEX, exist_ok=True)
_mats = {}


def material(modelo, slot):
    """Material da textura de cor do glTF; nas folhas (alphaMode BLEND) a cor ganha o recorte do mapa alpha."""
    base = slot.split('.')[0]
    if (modelo, base) in _mats: return _mats[(modelo, base)]
    pasta = os.path.join(PH, modelo)
    g = json.load(open(os.path.join(pasta, modelo + '_2k.gltf')))
    gm = next(m for m in g['materials'] if m['name'] == base)
    uri = g['images'][g['textures'][gm['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['uri']
    cor = bpy.data.images.load(os.path.join(pasta, uri), check_existing=True)
    alfa = next((f for f in os.listdir(os.path.join(pasta, 'textures')) if 'alpha' in f), None)
    if gm.get('alphaMode') == 'BLEND' and alfa:
        arq = os.path.join(TEX, f'{base}_rgba.png')
        if not os.path.exists(arq):
            a = bpy.data.images.load(os.path.join(pasta, 'textures', alfa)); a.colorspace_settings.name = 'Non-Color'
            w, h = cor.size; assert tuple(a.size) == (w, h), (base, cor.size, a.size)
            pc = np.empty(w * h * 4, np.float32); cor.pixels.foreach_get(pc)
            pa = np.empty(w * h * 4, np.float32); a.pixels.foreach_get(pa)
            pc = pc.reshape(-1, 4); pc[:, 3] = pa.reshape(-1, 4)[:, 0]
            img = bpy.data.images.new(base + '_rgba', w, h, alpha=True)
            img.pixels.foreach_set(pc.ravel()); img.filepath_raw = arq; img.file_format = 'PNG'; img.save()
            bpy.data.images.remove(img); bpy.data.images.remove(a)
        cor = bpy.data.images.load(arq, check_existing=True)
    m = bpy.data.materials.new(base); m.use_nodes = True; nt = m.node_tree
    b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 0.8
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = cor
    nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    if cor.filepath.endswith('_rgba.png'): nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    _mats[(modelo, base)] = m
    return m


def folha_lisa_no_bake(ligar):
    """O vértice da folha fica na borda do recorte: ali a textura é o fundo preto do atlas e o alpha é 0, e o passe
    DIFFUSE (luz ÷ cor) dá zero. No bake cada material usa a cor média da textura (constante) e a folha só é
    recortada para os raios de sombra (sol e céu chegam por eles); no site a textura volta a dar o desenho."""
    for m in _mats.values():
        nt = m.node_tree; b = nt.nodes['Principled BSDF']; t = next(n for n in nt.nodes if n.type == 'TEX_IMAGE')
        folha = t.image.filepath.endswith('_rgba.png')
        if ligar:
            px = np.empty(t.image.size[0] * t.image.size[1] * 4, np.float32); t.image.pixels.foreach_get(px); px = px.reshape(-1, 4)
            uteis = px[:, 3] > 0.5 if folha else px[:, :3].max(1) > 0.03       # sem o fundo preto do atlas
            media = px[uteis, :3].mean(0) ** 2.2                             # sRGB → linear (aproximado)
            rgb = nt.nodes.new('ShaderNodeRGB'); rgb.name = 'bake_cor'; rgb.outputs[0].default_value = (*media, 1)
            nt.links.new(rgb.outputs[0], b.inputs['Base Color'])
            if not folha: continue
            lp = nt.nodes.new('ShaderNodeLightPath'); lp.name = 'bake_lp'
            inv = nt.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; inv.name = 'bake_inv'
            mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'; mx.name = 'bake_max'
            nt.links.new(lp.outputs['Is Shadow Ray'], inv.inputs[1])
            nt.links.new(t.outputs['Alpha'], mx.inputs[0]); nt.links.new(inv.outputs[0], mx.inputs[1])
            nt.links.new(mx.outputs[0], b.inputs['Alpha'])
        else:
            for n in [n for n in nt.nodes if n.name.startswith('bake_')]: nt.nodes.remove(n)
            nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
            if folha: nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])


def podar(me, teto, folhas, semente=7):
    """Reduz a árvore a ~teto triângulos sem desmanchar folhas: cada folha e cada galhinho é uma ilha (peça solta).
    O tronco (material com poucas ilhas) fica inteiro. Cada folha (7 a 20 triângulos no original) vira um quadro de
    2 triângulos: o retângulo do UV dela, levado ao 3D pelo ajuste afim UV → posição da própria folha (o recorte da
    textura continua dando o desenho). Das folhas e dos galhinhos fica uma fração sorteada (60% / 40% do orçamento);
    se faltar folha, as que ficam crescem (até 1,8×) para a copa não ralear. folhas = índices dos materiais de folha."""
    rng = np.random.default_rng(semente)
    nv, npo, nl = len(me.vertices), len(me.polygons), len(me.loops)
    co = np.empty(nv * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    ls = np.empty(npo, np.int32); me.polygons.foreach_get('loop_start', ls)
    lt = np.empty(npo, np.int32); me.polygons.foreach_get('loop_total', lt)
    mi = np.empty(npo, np.int32); me.polygons.foreach_get('material_index', mi)
    lv = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', lv)
    uv = np.empty(nl * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    pdl = np.repeat(np.arange(npo), lt)                          # polígono de cada loop
    lab = np.arange(nv)
    while True:                                                  # ilhas: menor índice de vértice ligado
        m = np.full(npo, nv); np.minimum.at(m, pdl, lab[lv])
        novo = lab.copy(); np.minimum.at(novo, lv, m[pdl]); novo = novo[novo]
        if (novo == lab).all(): break
        lab = novo
    ilha = lab[lv[ls]]                                           # ilha de cada polígono
    tris = lt - 2
    pecas = {i: np.unique(ilha[mi == i]) for i in np.unique(mi)}
    tronco = [i for i, u in pecas.items() if len(u) <= 20 and i not in folhas]
    resto = teto - sum(tris[mi == i].sum() for i in tronco)
    galhos = [i for i in pecas if i not in tronco and i not in folhas]
    n_g = sum(tris[mi == i].sum() for i in galhos); n_f = sum(2 * len(pecas[i]) for i in pecas if i in folhas)
    f_g = min(1.0, 0.4 * resto / n_g) if n_g else 1.0
    f_f = min(1.0, (resto - f_g * n_g) / n_f) if n_f else 1.0
    escala = min(1.8, 1 / math.sqrt(f_f)) if f_f < 1 else 1.0
    fica = np.zeros(nv, bool)                                    # por ilha (índice = vértice representante)
    for i in tronco: fica[pecas[i]] = True
    for i in galhos: fica[pecas[i][rng.random(len(pecas[i])) < f_g]] = True
    pk = fica[ilha] & ~np.isin(mi, folhas)
    lk = np.repeat(pk, lt)
    usados = np.unique(lv[lk]); mapa = np.full(nv, -1, np.int64); mapa[usados] = np.arange(len(usados))
    V, L, PT, PM, UV = [co[usados]], [mapa[lv[lk]]], [lt[pk]], [mi[pk]], [uv[lk]]
    base = len(usados)
    for i in folhas:                                             # quadros das folhas
        lf = np.repeat(mi == i, lt)
        _, k = np.unique(lab[lv[lf]], return_inverse=True); K = k.max() + 1
        x = np.concatenate([uv[lf], np.ones((lf.sum(), 1), np.float32)], 1).astype(np.float64); y = co[lv[lf]].astype(np.float64)
        M = np.zeros((K, 3, 3)); np.add.at(M, k, x[:, :, None] * x[:, None, :])
        R = np.zeros((K, 3, 3)); np.add.at(R, k, x[:, :, None] * y[:, None, :])
        A = np.linalg.solve(M + np.eye(3) * 1e-9, R)                # posição = [u v 1] · A
        u0 = np.full((K, 2), np.inf); np.minimum.at(u0, k, uv[lf]); u1 = np.full((K, 2), -np.inf); np.maximum.at(u1, k, uv[lf])
        sel = rng.random(K) < f_f
        u0, u1, A = u0[sel], u1[sel], A[sel]; K = len(A)
        cuv = np.stack([u0, np.stack([u1[:, 0], u0[:, 1]], 1), u1, np.stack([u0[:, 0], u1[:, 1]], 1)], 1)   # K × 4 × 2
        cco = np.einsum('kcj,kjd->kcd', np.concatenate([cuv, np.ones((K, 4, 1))], 2), A)
        if escala > 1: c = cco.mean(1, keepdims=True); cco = c + (cco - c) * escala
        V.append(cco.reshape(-1, 3).astype(np.float32)); UV.append(cuv.reshape(-1, 2).astype(np.float32))
        L.append(base + np.arange(K * 4)); PT.append(np.full(K, 4, np.int32)); PM.append(np.full(K, i, np.int32)); base += K * 4
    V, L, PT, PM, UV = (np.concatenate(a) for a in (V, L, PT, PM, UV))
    novo = bpy.data.meshes.new(me.name + '_web')
    novo.vertices.add(len(V)); novo.vertices.foreach_set('co', V.ravel())
    novo.loops.add(len(L)); novo.loops.foreach_set('vertex_index', L.astype(np.int32))
    novo.polygons.add(len(PT))
    novo.polygons.foreach_set('loop_start', (np.cumsum(PT) - PT).astype(np.int32))
    novo.polygons.foreach_set('loop_total', PT.astype(np.int32)); novo.polygons.foreach_set('material_index', PM.astype(np.int32))
    u = novo.uv_layers.new(name='UVMap'); u.data.foreach_set('uv', UV.ravel())
    for m in me.materials: novo.materials.append(m)
    novo.update(calc_edges=True)
    print(f'   poda: galhos {f_g:.2f}, folhas {f_f:.2f} (×{escala:.2f}) em quadros', flush=True)
    return novo


def preparar(nome, modelo, objeto, teto, giro):
    with bpy.data.libraries.load(os.path.join(PH, modelo, modelo + '_2k.blend'), link=False) as (de, para):
        para.objects = [objeto]
    src = para.objects[0]
    me = src.data
    for i, s in enumerate(me.materials): me.materials[i] = material(modelo, s.name)   # clear() zeraria o índice das faces
    for a in [a.name for a in me.attributes if not a.name.startswith('.') and a.name not in ('position', 'material_index', 'UVMap')]:
        me.attributes.remove(me.attributes[a])                    # dados do gerador (vento, ids, cores): não vão para o site
    ob = bpy.data.objects.new(nome, me); cena.collection.objects.link(ob)
    bpy.data.objects.remove(src)
    me.calc_loop_triangles(); n = len(me.loop_triangles)
    if True:                                 # folhas em quadros + poda (o DECIMATE some com as folhas pequenas primeiro)
        folhas = [i for i, m in enumerate(me.materials) if next(t for t in m.node_tree.nodes if t.type == 'TEX_IMAGE').image.filepath.endswith('_rgba.png')]
        novo = podar(me, teto, folhas); ob.data = novo
        bpy.data.meshes.remove(me); me = novo
    vs = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', vs); vs = vs.reshape(-1, 3)
    base = Vector(((vs[:, 0].min() + vs[:, 0].max()) / 2, (vs[:, 1].min() + vs[:, 1].max()) / 2, vs[:, 2].min()))
    me.transform(Matrix.Rotation(math.radians(giro), 4, 'Z') @ Matrix.Translation(-base))   # base no chão, centro na origem
    me.calc_loop_triangles()
    return ob, len(me.loop_triangles)


# ───────── Prepara as variantes ─────────
obs = {}
for nome, (modelo, objeto, teto, giro) in VARIANTES.items():
    ob, n = preparar(nome, modelo, objeto, teto, giro)
    obs[nome] = ob
    print(f'ok {nome}: {n} triângulos, {ob.dimensions.z:.1f} m de altura', flush=True)

# ───────── Grava a luz nos vértices: céu e sol de casa.py, chão de grama para a luz rebatida ─────────
ceu(cena, forca=1.0, zenite=(0.04, 0.13, 0.48), horizonte=(0.92, 0.78, 0.62), nuvens=0.7, meio=(0.2, 0.36, 0.68))
sol(cena, SOL, forca=4.6, cor=(1.0, 0.76, 0.5))
gm = bpy.data.materials.new('chao'); gm.use_nodes = True
gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.09, 0.16, 0.04, 1)
gm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.95
chao = bpy.data.meshes.new('chao'); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=200); bm.to_mesh(chao); bm.free()
chao.materials.append(gm); chao_ob = bpy.data.objects.new('chao', chao); cena.collection.objects.link(chao_ob)
amostras = int(args[args.index('--amostras') + 1]) if '--amostras' in args else 256
configurar_render(cena, amostras, 64, 64)
folha_lisa_no_bake(True)
escalas = {}
for nome, ob in obs.items():
    for o in obs.values(): o.hide_render = o is not ob           # uma por vez: sem sombra da vizinha
    me = ob.data
    luz = me.color_attributes.new('luz', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = luz
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS', use_clear=True)
    c = np.empty(len(me.vertices) * 4, np.float32); luz.data.foreach_get('color', c); c = c.reshape(-1, 4)
    escala = float(np.percentile(c[:, :3].max(axis=1), 99.5) * 1.05)
    c[:, :3] = np.clip(c[:, :3] / escala, 0, 1); c[:, 3] = 1
    luz.data.foreach_set('color', c.ravel())
    escalas[nome] = {'k': round(escala, 4), 'h': round(ob.dimensions.z, 3)}
    print(f'luz {nome}: escala {escala:.3f}, mediana {np.median(c[:, :3]) * escala:.3f}, zerados {np.mean(c[:, :3].max(1) < 1e-4):.1%}', flush=True)
for o in obs.values(): o.hide_render = False
folha_lisa_no_bake(False)

if '--previa' in args:                       # todas lado a lado, com a luz gravada (cor × vértice), sem sol nem céu
    x = 0
    for nome, ob in obs.items():
        ob.location.x = x + ob.dimensions.x / 2; x += ob.dimensions.x + 1
    for m in {m for ob in obs.values() for m in ob.data.materials}:
        nt = m.node_tree; b = nt.nodes['Principled BSDF']; t = next(n for n in nt.nodes if n.type == 'TEX_IMAGE')
        va = nt.nodes.new('ShaderNodeVertexColor'); va.layer_name = 'luz'
        mul = nt.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 1
        nt.links.new(t.outputs['Color'], mul.inputs['A']); nt.links.new(va.outputs['Color'], mul.inputs['B'])
        em = nt.nodes.new('ShaderNodeEmission'); nt.links.new(mul.outputs['Result'], em.inputs['Color']); em.inputs['Strength'].default_value = 1.5
        tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader')
        if b.inputs['Alpha'].links: nt.links.new(t.outputs['Alpha'], mx.inputs['Fac'])
        else: mx.inputs['Fac'].default_value = 1
        nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2])
        nt.links.new(mx.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    chao_ob.hide_render = True
    for o in [o for o in cena.objects if o.type == 'LIGHT']: o.hide_render = True
    cena.world = None
    cam = camera(cena, (x / 2, 0, 5), 4, x * 1.15, 50, 0)
    configurar_render(cena, 64, 2400, 700); cena.render.film_transparent = True
    cena.view_settings.view_transform = 'Standard'
    cena.render.filepath = os.path.join(RENDER, 'arvores3d.png'); bpy.ops.render.render(write_still=True)
    print('ok previa', cena.render.filepath, flush=True)
    for ob in obs.values(): ob.location.x = 0
    for m in {m for ob in obs.values() for m in ob.data.materials}:   # volta ao Principled: o exportador tira a textura dele
        nt = m.node_tree
        for n in [n for n in nt.nodes if n.type in ('VERTEX_COLOR', 'MIX', 'EMISSION', 'BSDF_TRANSPARENT', 'MIX_SHADER')]: nt.nodes.remove(n)
        nt.links.new(nt.nodes['Principled BSDF'].outputs['BSDF'], nt.nodes['Material Output'].inputs['Surface'])

# ───────── Exporta para o site (e para o bake da casa) ─────────
bpy.data.objects.remove(chao_ob)
bpy.ops.object.select_all(action='DESELECT')
for ob in obs.values(): ob.select_set(True)
destino = os.path.join(RAIZ, 'img', '3d')
os.makedirs(os.path.join(RAIZ, 'blender', 'export'), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(RAIZ, 'blender', 'export', 'arvores3d.glb'), export_format='GLB', use_selection=True,
                          export_texcoords=True, export_normals=False, export_vertex_color='ACTIVE', export_materials='EXPORT',
                          export_image_format='WEBP', export_image_quality=90,     # 2k mantido; 100 dobrava o arquivo
                          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_yup=True)
json.dump(escalas, open(os.path.join(destino, 'arvores3d.json'), 'w'), indent=1)
print('ok arvores3d.glb', round(os.path.getsize(os.path.join(RAIZ, 'blender', 'export', 'arvores3d.glb')) / 1e6, 1), 'MB', flush=True)
