"""Partes usadas pelos scripts do Blender deste projeto (prédio e planta do andar).

Coordenadas: as medidas vêm do modelo three.js antigo (x direita, y para cima, z para a frente).
Lote.caixa recebe nesse sistema e converte para o do Blender (x, -z, y).
"""
import bpy, bmesh, math, os
from mathutils import Vector

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BL = os.path.join(RAIZ, 'blender')
TEXTURAS = os.path.join(BL, 'texturas')
MODELOS = os.path.join(BL, 'modelos')
RENDER = os.path.join(BL, 'render')


def limpar_cena():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def configurar_render(cena, amostras, largura, altura, gpu=True):
    """Cycles na GPU quando houver, fundo transparente (vidro também), AgX."""
    cena.render.engine = 'CYCLES'
    cy = cena.cycles
    cy.samples = amostras; cy.use_denoising = True; cy.device = 'CPU'
    cy.max_bounces = 8; cy.diffuse_bounces = 3; cy.glossy_bounces = 4; cy.transmission_bounces = 8
    cy.caustics_reflective = cy.caustics_refractive = False
    cy.sample_clamp_indirect = 6
    try:
        if not gpu: raise RuntimeError('CPU pedida')
        pref = bpy.context.preferences.addons['cycles'].preferences
        for tipo in ('OPTIX', 'CUDA', 'HIP', 'METAL'):
            try:
                pref.compute_device_type = tipo; pref.get_devices()
                if any(d.type != 'CPU' for d in pref.devices):
                    for d in pref.devices: d.use = d.type != 'CPU'
                    cy.device = 'GPU'; break
            except Exception: continue
    except Exception: pass
    print('Render em', cy.device, flush=True)
    cena.render.film_transparent = True
    cy.film_transparent_glass = True
    cena.render.resolution_x, cena.render.resolution_y = largura, altura
    cena.render.resolution_percentage = 100
    cena.render.image_settings.file_format = 'PNG'; cena.render.image_settings.color_mode = 'RGBA'
    transformacoes = [i.identifier for i in cena.view_settings.bl_rna.properties['view_transform'].enum_items]
    cena.view_settings.view_transform = 'AgX' if 'AgX' in transformacoes else 'Filmic'
    cena.view_settings.look = 'None'


# ───────── Geometria ─────────
class Lote:
    """Junta caixas por material num bmesh (um objeto por material no fim)."""

    def __init__(self, nome):
        self.nome = nome; self.partes = {}

    def caixa(self, mat, x1, x2, y1, y2, z1, z2):
        x1, x2 = sorted((x1, x2)); y1, y2 = sorted((y1, y2)); z1, z2 = sorted((z1, z2))
        bm = self.partes.setdefault(mat, bmesh.new())
        vs = bmesh.ops.create_cube(bm, size=1.0)['verts']
        bmesh.ops.scale(bm, vec=(x2 - x1, z2 - z1, y2 - y1), verts=vs)
        bmesh.ops.translate(bm, vec=((x1 + x2) / 2, -(z1 + z2) / 2, (y1 + y2) / 2), verts=vs)

    def cilindro(self, mat, x, y1, y2, z, r, lados=32):
        lados = max(lados, 32)                                  # peça curva: no mínimo 32 lados (sem facetas)
        bm = self.partes.setdefault(mat, bmesh.new())
        vs = bmesh.ops.create_cone(bm, cap_ends=True, segments=lados, radius1=r, radius2=r, depth=y2 - y1)['verts']
        bmesh.ops.translate(bm, vec=(x, -z, (y1 + y2) / 2), verts=vs)

    def esfera(self, mat, x, y, z, r, achatar=1.0, sub=3):
        sub = max(sub, 3)                                       # 3 subdivisões: ~40 arestas no equador
        bm = self.partes.setdefault(mat, bmesh.new())
        vs = bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)['verts']
        bmesh.ops.scale(bm, vec=(1, 1, achatar), verts=vs)
        bmesh.ops.translate(bm, vec=(x, -z, y), verts=vs)

    def barra(self, mat, p1, p2, r=0.02, lados=32):
        """Cilindro entre dois pontos (x, altura, z) — corrimãos e montantes inclinados."""
        lados = max(lados, 32)
        a = Vector((p1[0], -p1[2], p1[1])); b = Vector((p2[0], -p2[2], p2[1]))
        d = b - a
        bm = self.partes.setdefault(mat, bmesh.new())
        vs = bmesh.ops.create_cone(bm, cap_ends=True, segments=lados, radius1=r, radius2=r, depth=d.length)['verts']
        bmesh.ops.rotate(bm, verts=vs, cent=(0, 0, 0), matrix=d.to_track_quat('Z', 'Y').to_matrix())
        bmesh.ops.translate(bm, vec=(a + b) / 2, verts=vs)

    def cortina(self, mat, x1, z1, x2, z2, y1, y2, onda=0.045, passo=0.16, esp=0.012):
        """Cortina franzida de (x1,z1) a (x2,z2) no chão, de y1 a y2 de altura: duas faces onduladas fechadas."""
        bm = self.partes.setdefault(mat, bmesh.new())
        dx, dz = x2 - x1, z2 - z1; comp = math.hypot(dx, dz)
        ux, uz = dx / comp, dz / comp; nx, nz = -uz, ux
        n = max(6, int(comp / passo * 6))
        faces = []
        for lado in (-1, 1):
            linha = []
            for i in range(n + 1):
                t = i / n; s = math.sin(t * comp / passo * 2 * math.pi) * onda + lado * esp / 2
                x, z = x1 + ux * comp * t + nx * s, z1 + uz * comp * t + nz * s
                linha.append((bm.verts.new((x, -z, y1)), bm.verts.new((x, -z, y2))))
            faces.append(linha)
        A, B = faces
        for i in range(n):
            bm.faces.new((A[i][0], A[i + 1][0], A[i + 1][1], A[i][1]))
            bm.faces.new((B[i][1], B[i + 1][1], B[i + 1][0], B[i][0]))
            bm.faces.new((A[i][1], A[i + 1][1], B[i + 1][1], B[i][1]))
            bm.faces.new((B[i][0], B[i + 1][0], A[i + 1][0], A[i][0]))
        bm.faces.new((A[0][0], A[0][1], B[0][1], B[0][0])); bm.faces.new((B[n][0], B[n][1], A[n][1], A[n][0]))

    def montar(self, pai=None, chanfro=0.0, sem_chanfro=()):
        objs = []
        for mat, bm in self.partes.items():
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            me = bpy.data.meshes.new(f'{self.nome}_{mat.name}')
            bm.to_mesh(me); bm.free()
            me.materials.append(mat)
            ob = bpy.data.objects.new(me.name, me)
            bpy.context.scene.collection.objects.link(ob)
            if pai: ob.parent = pai
            if chanfro and mat.name not in sem_chanfro:
                m = ob.modifiers.new('chanfro', 'BEVEL')
                m.width = chanfro; m.segments = 2; m.limit_method = 'ANGLE'
            objs.append(ob)
        self.partes = {}
        return objs


# ───────── Materiais ─────────
def cor_in(no, nome):
    """Entrada de cor do nó Mix (ele tem A/B de float, vetor e cor com o mesmo nome)."""
    return next(s for s in no.inputs if s.name == nome and s.type == 'RGBA')


def cor_out(no):
    return next(s for s in no.outputs if s.name == 'Result' and s.type == 'RGBA')


def _material(nome):
    mat = bpy.data.materials.get(nome)
    if mat: return mat, None
    mat = bpy.data.materials.new(nome); mat.use_nodes = True
    nt = mat.node_tree; nt.nodes.clear()   # no Blender 5 o material novo não vem com o Principled pronto
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled'); saida = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(bsdf.outputs[0], saida.inputs['Surface'])
    return mat, bsdf


def _bump(nt, bsdf, escala, forca, detalhe=4.0):
    ruido = nt.nodes.new('ShaderNodeTexNoise'); ruido.inputs['Scale'].default_value = escala
    ruido.inputs['Detail'].default_value = detalhe
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = forca; bump.inputs['Distance'].default_value = 0.02
    nt.links.new(ruido.outputs['Fac'], bump.inputs['Height']); nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return ruido


def liso(nome, cor, rug=0.6, metal=0.0, bump=0.0, variacao=0.0):
    """Cor sólida. variacao escurece levemente em manchas (reboco, concreto)."""
    mat, bsdf = _material(nome)
    if not bsdf: return mat
    nt = mat.node_tree
    bsdf.inputs['Base Color'].default_value = (*cor, 1)
    bsdf.inputs['Roughness'].default_value = rug; bsdf.inputs['Metallic'].default_value = metal
    if bump: _bump(nt, bsdf, 40, bump)
    if variacao:
        ruido = nt.nodes.new('ShaderNodeTexNoise'); ruido.inputs['Scale'].default_value = 1.5; ruido.inputs['Detail'].default_value = 6
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
        rampa = nt.nodes.new('ShaderNodeMapRange'); rampa.inputs['To Min'].default_value = 1 - variacao; rampa.inputs['To Max'].default_value = 1
        nt.links.new(ruido.outputs['Fac'], rampa.inputs['Value'])
        mix.inputs['Factor'].default_value = 1
        cor_in(mix, 'A').default_value = (*cor, 1)
        comb = nt.nodes.new('ShaderNodeCombineColor')
        for c in ('Red', 'Green', 'Blue'): nt.links.new(rampa.outputs['Result'], comb.inputs[c])
        nt.links.new(comb.outputs['Color'], cor_in(mix, 'B'))
        nt.links.new(cor_out(mix), bsdf.inputs['Base Color'])
    return mat


def textura(nome, arquivo, tamanho_m, rug=0.6, tom=None, bump=0.0, metal=0.0):
    """Imagem do Replicate projetada em caixa (dispensa UV). tamanho_m = metros que uma repetição cobre."""
    if not os.path.exists(os.path.join(TEXTURAS, arquivo)):        # textura não gerada: cor lisa no tom pedido
        print('sem textura', arquivo)
        return liso(nome, tom or (0.7, 0.7, 0.7), rug=rug, metal=metal)
    mat, bsdf = _material(nome)
    if not bsdf: return mat
    nt = mat.node_tree
    co = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1 / tamanho_m,) * 3
    img = nt.nodes.new('ShaderNodeTexImage'); img.projection = 'BOX'; img.projection_blend = 0.25
    img.image = bpy.data.images.load(os.path.join(TEXTURAS, arquivo), check_existing=True)
    nt.links.new(co.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], img.inputs['Vector'])
    saida_cor = img.outputs['Color']
    if tom:   # multiplica para puxar o tom da foto para a paleta
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1; cor_in(mix, 'B').default_value = (*tom, 1)
        nt.links.new(saida_cor, cor_in(mix, 'A')); saida_cor = cor_out(mix)
    nt.links.new(saida_cor, bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = rug; bsdf.inputs['Metallic'].default_value = metal
    if bump:
        b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = 0.01
        nt.links.new(img.outputs['Color'], b.inputs['Height']); nt.links.new(b.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def vidro(nome, cor=(0.86, 0.93, 0.93), rug=0.0, reflexo=1.0):
    """Vidro de caixilho: reflete e transmite; para sombras é transparente (o sol entra nos ambientes)."""
    mat, bsdf = _material(nome)
    if not bsdf: return mat
    nt = mat.node_tree
    bsdf.inputs['Base Color'].default_value = (*cor, 1)
    bsdf.inputs['Roughness'].default_value = rug
    bsdf.inputs['Transmission Weight'].default_value = 1.0
    bsdf.inputs['IOR'].default_value = 1.45
    bsdf.inputs['Specular IOR Level'].default_value = 0.5 * reflexo
    saida = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    caminho = nt.nodes.new('ShaderNodeLightPath'); transp = nt.nodes.new('ShaderNodeBsdfTransparent')
    transp.inputs['Color'].default_value = (*cor, 1)
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(caminho.outputs['Is Shadow Ray'], mix.inputs['Fac'])
    nt.links.new(bsdf.outputs[0], mix.inputs[1]); nt.links.new(transp.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], saida.inputs['Surface'])
    return mat


def emissao(nome, cor, forca):
    mat, bsdf = _material(nome)
    if not bsdf: return mat
    bsdf.inputs['Base Color'].default_value = (*cor, 1)
    bsdf.inputs['Emission Color'].default_value = (*cor, 1)
    bsdf.inputs['Emission Strength'].default_value = forca
    return mat


def translucido(nome, cor, luz=0.55, rug=0.8, arquivo=None, tamanho_m=0.5):
    """Tecido fino (cortina) ou folhagem: mistura difuso com translúcido."""
    mat, bsdf = _material(nome)
    if not bsdf: return mat
    nt = mat.node_tree
    bsdf.inputs['Base Color'].default_value = (*cor, 1); bsdf.inputs['Roughness'].default_value = rug
    saida = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    tr = nt.nodes.new('ShaderNodeBsdfTranslucent'); tr.inputs['Color'].default_value = (*cor, 1)
    if arquivo:
        co = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = (1 / tamanho_m,) * 3
        img = nt.nodes.new('ShaderNodeTexImage'); img.projection = 'BOX'; img.projection_blend = 0.25
        img.image = bpy.data.images.load(os.path.join(TEXTURAS, arquivo), check_existing=True)
        nt.links.new(co.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], img.inputs['Vector'])
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1; cor_in(mix, 'B').default_value = (*cor, 1)
        nt.links.new(img.outputs['Color'], cor_in(mix, 'A'))
        nt.links.new(cor_out(mix), bsdf.inputs['Base Color']); nt.links.new(cor_out(mix), tr.inputs['Color'])
    mixs = nt.nodes.new('ShaderNodeMixShader'); mixs.inputs['Fac'].default_value = luz
    nt.links.new(bsdf.outputs[0], mixs.inputs[1]); nt.links.new(tr.outputs[0], mixs.inputs[2])
    nt.links.new(mixs.outputs[0], saida.inputs['Surface'])
    return mat


def folhagem(nome, cor=(0.11, 0.24, 0.08)):
    """Copa e arbusto: verde com manchas, relevo de folhas e um pouco de luz atravessando."""
    mat = translucido(nome, cor, luz=0.25, rug=0.75)
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    _bump(nt, bsdf, 18, 0.8, detalhe=8)
    return mat


# ───────── Luz, céu e câmera ─────────
def ceu(cena, forca=1.0, zenite=(0.36, 0.52, 0.82), horizonte=(1.0, 0.92, 0.8), chao=(0.62, 0.58, 0.52), nuvens=0.75, meio=None):
    """Céu em degradê com nuvens procedurais: aparece só nos reflexos (o fundo do render é transparente)."""
    w = bpy.data.worlds.new('Ceu'); cena.world = w; w.use_nodes = True
    nt = w.node_tree; nt.nodes.clear()
    co = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(co.outputs['Generated'], sep.inputs[0])
    rampa = nt.nodes.new('ShaderNodeValToRGB'); cr = rampa.color_ramp
    cr.elements[0].position = 0.0; cr.elements[0].color = (*chao, 1)
    cr.elements[1].position = 1.0; cr.elements[1].color = (*zenite, 1)
    e = cr.elements.new(0.49); e.color = (*[c * 0.9 for c in horizonte], 1)
    e = cr.elements.new(0.51); e.color = (*horizonte, 1)
    e = cr.elements.new(0.56 if meio else 0.62); e.color = (*(meio or [(a + b) / 2 for a, b in zip(horizonte, zenite)]), 1)
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -1; mr.inputs['From Max'].default_value = 1
    nt.links.new(sep.outputs['Z'], mr.inputs['Value']); nt.links.new(mr.outputs['Result'], rampa.inputs['Fac'])
    # nuvens: ruído na direção "achatada" pelo z, para engrossar perto do horizonte
    div = nt.nodes.new('ShaderNodeVectorMath'); div.operation = 'DIVIDE'
    zz = nt.nodes.new('ShaderNodeMath'); zz.operation = 'ADD'; zz.inputs[1].default_value = 0.15
    nt.links.new(sep.outputs['Z'], zz.inputs[0])
    vz = nt.nodes.new('ShaderNodeCombineXYZ')
    for c in ('X', 'Y', 'Z'): nt.links.new(zz.outputs[0], vz.inputs[c])
    nt.links.new(co.outputs['Generated'], div.inputs[0]); nt.links.new(vz.outputs[0], div.inputs[1])
    ruido = nt.nodes.new('ShaderNodeTexNoise'); ruido.inputs['Scale'].default_value = 0.9; ruido.inputs['Detail'].default_value = 8
    ruido.inputs['Roughness'].default_value = 0.6
    nt.links.new(div.outputs[0], ruido.inputs['Vector'])
    corte = nt.nodes.new('ShaderNodeMapRange'); corte.inputs['From Min'].default_value = 0.52; corte.inputs['From Max'].default_value = 0.75
    nt.links.new(ruido.outputs['Fac'], corte.inputs['Value'])
    acima = nt.nodes.new('ShaderNodeMapRange'); acima.inputs['From Min'].default_value = 0.02; acima.inputs['From Max'].default_value = 0.2
    nt.links.new(sep.outputs['Z'], acima.inputs['Value'])
    mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'
    nt.links.new(corte.outputs['Result'], mul.inputs[0]); nt.links.new(acima.outputs['Result'], mul.inputs[1])
    mul2 = nt.nodes.new('ShaderNodeMath'); mul2.operation = 'MULTIPLY'; mul2.inputs[1].default_value = nuvens
    nt.links.new(mul.outputs[0], mul2.inputs[0])
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    cor_in(mix, 'B').default_value = (1.0, 0.98, 0.95, 1)
    nt.links.new(mul2.outputs[0], mix.inputs['Factor']); nt.links.new(rampa.outputs['Color'], cor_in(mix, 'A'))
    fundo = nt.nodes.new('ShaderNodeBackground'); fundo.inputs['Strength'].default_value = forca
    saida = nt.nodes.new('ShaderNodeOutputWorld')
    nt.links.new(cor_out(mix), fundo.inputs['Color']); nt.links.new(fundo.outputs[0], saida.inputs['Surface'])
    return w


def sol(cena, direcao, forca=4.0, cor=(1.0, 0.92, 0.8), angulo=1.5):
    luz = bpy.data.lights.new('Sol', 'SUN'); luz.energy = forca; luz.color = cor; luz.angle = math.radians(angulo)
    ob = bpy.data.objects.new('Sol', luz); cena.collection.objects.link(ob)
    ob.rotation_euler = Vector(direcao).normalized().to_track_quat('Z', 'Y').to_euler()
    return ob


def camera(cena, alvo, elevacao_graus, distancia, lente, azimute_graus=0.0):
    dados = bpy.data.cameras.new('Cam'); dados.lens = lente; dados.sensor_width = 36
    dados.clip_start = 1; dados.clip_end = 1000
    cam = bpy.data.objects.new('Cam', dados); cena.collection.objects.link(cam); cena.camera = cam
    el, az = math.radians(elevacao_graus), math.radians(azimute_graus)
    alvo = Vector(alvo)
    cam.location = alvo + Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))) * distancia
    cam.rotation_euler = (alvo - cam.location).to_track_quat('-Z', 'Y').to_euler()
    return cam


def captador_de_sombra(cena, z, tamanho=400):
    me = bpy.data.meshes.new('Chao'); bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=tamanho / 2); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('Chao', me); cena.collection.objects.link(ob)
    ob.location.z = z; ob.is_shadow_catcher = True
    return ob


# ───────── Objetos 3D gerados (TRELLIS) ─────────
_IMAGENS = {}                      # nome do modelo -> texturas da primeira importação


def importar_objeto(nome, x, y, z, altura=None, largura=None, comprimento=None, rot=0.0, pai=None, y_blender=False, corta_base=0.0):
    """Importa blender/modelos/<nome>.glb, escala por altura (ou largura/comprimento, em metros) e apoia o centro
    da base em (x, y, z). x, y em metros do terreno (y para baixo); y_blender=True usa o Y do Blender.
    rot = giro em graus em torno de Z, 0 = como o modelo veio."""
    from mathutils import Matrix
    arq = os.path.join(MODELOS, nome + '.glb')
    if not os.path.exists(arq):
        print('sem modelo', nome); return None
    antes = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=arq)
    novos = [o for o in bpy.data.objects if o not in antes]
    malhas = [o for o in novos if o.type == 'MESH']
    for o in novos: o.parent = None
    bpy.ops.object.select_all(action='DESELECT')
    for o in malhas: o.select_set(True)
    bpy.context.view_layer.objects.active = malhas[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    sobras = [o for o in novos if o.type != 'MESH']               # o join apaga as malhas unidas; só sobram os vazios
    if len(malhas) > 1: bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    for o in sobras: bpy.data.objects.remove(o)
    # o mesmo modelo importado de novo traz cópias idênticas das texturas: aponta para as da primeira vez (economiza RAM)
    nos = [n for m in ob.data.materials if m and m.node_tree for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image]
    if nome in _IMAGENS and len(_IMAGENS[nome]) == len(nos):
        for n, im in zip(nos, _IMAGENS[nome]):
            velha = n.image; n.image = im
            if velha is not im and velha.users == 0: bpy.data.images.remove(velha)
    else:
        _IMAGENS[nome] = [n.image for n in nos]
    if corta_base:                          # placa de sombra grudada na base (TRELLIS): apaga o que fica rente ao chão
        import bmesh
        bm = bmesh.new(); bm.from_mesh(ob.data)
        zs = [v.co.z for v in bm.verts]; z0 = min(zs); h = max(zs) - z0
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < z0 + corta_base * h], context='VERTS')
        bm.to_mesh(ob.data); bm.free()
    pts = [v.co.copy() for v in ob.data.vertices]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    dim = mx - mn
    f = (altura / dim.z) if altura else (largura / dim.x) if largura else (comprimento / dim.y)
    ob.data.transform(Matrix.Translation(-Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))))
    ob.data.transform(Matrix.Scale(f, 4))
    ob.rotation_mode = 'XYZ'                # o glTF chega em quatérnio: sem isto o giro em euler era ignorado
    ob.location = (x, y if y_blender else -y, z); ob.rotation_euler.z = math.radians(rot)
    ob.name = nome; ob['glb'] = True        # objeto TRELLIS: mantém o UV da textura original no bake
    for m in ob.data.materials:             # glTF vem metálico=1 e rugoso=1: metal puro não tem cor difusa (o bake saía preto)
        b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m and m.use_nodes else None
        if b:
            b.inputs['Metallic'].default_value = 0.0
            b.inputs['Roughness'].default_value = 0.3 if nome == 'carro' else 0.7
    if pai: ob.parent = pai
    return ob
