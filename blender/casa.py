"""Casa (sobrado de 276 m²) modelada com as medidas das pranchas de aprovação.

    blender -b -P blender/casa.py -- --teste [--vista frente|fundo|alto|sala] [--tamanho 1400] [--amostras 64]
    blender -b -P blender/casa.py -- --salvar          (grava blender/casa.blend)

Coordenadas de entrada: metros do terreno das pranchas — x para a direita (0..14), y para baixo (0 = fundo/piscina,
35 = rua). Pisos em z. Lote.caixa(mat, x1, x2, z1, z2, y1, y2) já converte para o Blender (Y = -y).
Referência de níveis: térreo piso 0,45 | laje 3,45–3,65 | forro superior 6,65 | laje de cobertura 6,65–7,05.
"""
import bpy, math, os, sys, json
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(nome, padrao):
    return type(padrao)(args[args.index(nome) + 1]) if nome in args else padrao

T = 0.17                                   # espessura das paredes
PISO0, LAJE_B, LAJE_T, FORRO2, TETO = 0.45, 3.45, 3.65, 6.65, 7.05
X0, X1 = 2.05, 11.95                       # largura do térreo (cota 9,90)

cena = limpar_cena()
giro = bpy.data.objects.new('Giro', None); cena.collection.objects.link(giro)

# ───────── Materiais ─────────
M = dict(
    reboco=textura('reboco', 'reboco.png', 2.5, rug=0.85, tom=(1.0, 0.87, 0.72)),
    branco=liso('branco', (0.86, 0.83, 0.78), rug=0.85, variacao=0.03),
    concreto=textura('concreto', 'concreto.png', 2.2, rug=0.8, tom=(0.5, 0.5, 0.49), bump=0.5),
    forro=liso('forro', (0.92, 0.88, 0.8), rug=0.8),
    caixilho=liso('caixilho', (0.03, 0.032, 0.035), rug=0.35, metal=0.6),
    vidro=vidro('vidro', (0.66, 0.76, 0.77), reflexo=1.7),
    guarda=vidro('guarda_corpo', (0.86, 0.94, 0.93), reflexo=1.2),
    ripado=textura('ripado', 'ripado.png', 1.4, rug=0.55, tom=(0.92, 0.5, 0.3)),
    pedra=textura('pedra', 'pedra.png', 1.6, rug=0.55, bump=0.6, tom=(0.78, 0.66, 0.55)),
    calcada=textura('calcada', 'calcada.png', 3.0, rug=0.85, tom=(1.0, 0.97, 0.92)),
    grama=textura('grama', 'grama.png', 1.2, rug=0.95, tom=(0.7, 0.78, 0.4)),
    deck=textura('deck', 'deck.png', 1.8, rug=0.6),
    degrau=textura('degrau', 'nogueira.png', 0.7, rug=0.45, tom=(1.1, 0.9, 0.75)),
    piso=textura('piso', 'porcelanato.png', 1.8, rug=0.22),
    piso2=textura('piso2', 'piso_quarto.png', 1.8, rug=0.15),
    parede_int=liso('parede_int', (0.88, 0.83, 0.75), rug=0.9),
    parede_int2=liso('parede_int2', (0.88, 0.83, 0.75), rug=0.9),          # mesma tinta no superior: textura de luz própria
    sofa=liso('sofa', (0.74, 0.68, 0.6), rug=0.95),
    cama=liso('cama', (0.9, 0.86, 0.8), rug=0.95),
    madeira=textura('madeira', 'nogueira.png', 0.8, rug=0.45, tom=(0.62, 0.44, 0.32)),     # nogueira escura das fotos
    agua=liso('agua', (0.05, 0.62, 0.66), rug=0.05),
    borda=liso('borda_piscina', (0.82, 0.82, 0.78), rug=0.5),
    folha=folhagem('folhagem'),
    folha2=folhagem('folhagem_clara', (0.2, 0.32, 0.11)),
    cortina=translucido('cortina', (0.93, 0.9, 0.84), luz=0.6, arquivo='linho.png', tamanho_m=0.35),
    luz=emissao('luz_interna', (1.0, 0.66, 0.34), 40),
    tecido=textura('tecido', 'boucle.png', 0.45, rug=0.95, bump=0.4),
    marmore=textura('marmore', 'marmore.png', 1.2, rug=0.15),
    granito=liso('granito', (0.055, 0.052, 0.05), rug=0.3),
    preto=liso('preto', (0.025, 0.025, 0.027), rug=0.4, metal=0.3),
    palha=textura('palha', 'palha.png', 0.3, rug=0.8, bump=0.5),
    tapete=textura('tapete', 'linho.png', 0.6, rug=1.0, tom=(0.95, 0.88, 0.78)),
    metal=liso('metal_inox', (0.62, 0.63, 0.65), rug=0.3),          # metal=0: o bake só grava o difuso
    carro=liso('carro', (0.9, 0.9, 0.92), rug=0.25, metal=0.4),
    olive=liso('olive', (0.28, 0.32, 0.18), rug=0.95),
    cinza=liso('cinza', (0.46, 0.43, 0.4), rug=0.95),
    # 2026-12-18: acabamentos das fotos do cliente
    pedra_branca=textura('pedra_branca', 'pedra_branca.png', 1.1, rug=0.8, bump=0.5, tom=(0.97, 0.94, 0.88)),
    tijolo=textura('tijolo', 'tijolo.png', 0.9, rug=0.9, tom=(0.8, 0.62, 0.5)),
    marmore_greige=textura('marmore_greige', 'marmore_greige.png', 1.4, rug=0.2, tom=(0.78, 0.72, 0.66)),
    travertino=textura('travertino', 'travertino.png', 1.2, rug=0.4),
    carvalho=textura('carvalho', 'carvalho.png', 1.2, rug=0.5, tom=(0.95, 0.8, 0.62)),
    cerca=textura('cerca_viva', 'cerca_viva.png', 0.9, rug=0.9, bump=0.6, tom=(0.75, 0.85, 0.6)),
    calacatta=textura('calacatta', 'calacatta.png', 2.2, rug=0.15),
    estofado=textura('estofado', 'linho.png', 0.5, rug=0.95, tom=(0.9, 0.84, 0.76)),
    dourado=liso('dourado', (0.5, 0.34, 0.16), rug=0.35),
    laca=liso('laca', (0.9, 0.88, 0.84), rug=0.5),
    taupe=liso('taupe', (0.42, 0.38, 0.33), rug=0.6),
    vidro_fosco=liso('vidro_fosco', (0.8, 0.86, 0.82), rug=0.15),
    luz_suave=emissao('luz_suave', (1.0, 0.82, 0.58), 5),
    fogo=emissao('fogo', (1.0, 0.42, 0.1), 30),
    asfalto=liso('asfalto', (0.16, 0.16, 0.165), rug=0.9, variacao=0.15),
    terra=liso('terra', (0.2, 0.15, 0.11), rug=1.0, variacao=0.3),
    seixo=liso('seixo', (0.85, 0.83, 0.8), rug=0.8, bump=0.6),
    # 2026-12-19: segunda rodada pelas fotos
    ripado_int=textura('ripado_nogueira', 'ripado.png', 1.4, rug=0.55, tom=(0.34, 0.2, 0.12)),   # ripado da parede da TV
    porta=liso('porta_preta', (0.03, 0.03, 0.032), rug=0.55),
    porta_mad=textura('porta_madeira', 'nogueira.png', 0.8, rug=0.5, tom=(0.42, 0.24, 0.16)),
    louca=liso('louca_preta', (0.035, 0.035, 0.037), rug=0.3),
)
# concreto aparente com marcas de fôrma (tábuas horizontais)
_nt = M['concreto'].node_tree
_bsdf = next(n for n in _nt.nodes if n.type == 'BSDF_PRINCIPLED')
_onda = _nt.nodes.new('ShaderNodeTexWave'); _onda.wave_type = 'BANDS'; _onda.bands_direction = 'Z'
_onda.inputs['Scale'].default_value = 1.75; _onda.inputs['Distortion'].default_value = 1.2; _onda.inputs['Detail'].default_value = 3
_coord = _nt.nodes.new('ShaderNodeTexCoord'); _nt.links.new(_coord.outputs['Object'], _onda.inputs['Vector'])   # em metros: tábuas de ~18 cm
_b2 = _nt.nodes.new('ShaderNodeBump'); _b2.inputs['Strength'].default_value = 0.35; _b2.inputs['Distance'].default_value = 0.02
_nt.links.new(_onda.outputs['Fac'], _b2.inputs['Height'])
if _bsdf.inputs['Normal'].links:
    _b2.inputs['Normal'].default_value = (0, 0, 1)
    _nt.links.new(_bsdf.inputs['Normal'].links[0].from_socket, _b2.inputs['Normal'])
_nt.links.new(_b2.outputs['Normal'], _bsdf.inputs['Normal'])
# as tábuas também na cor (só o relevo some ao sol): faixas um pouco mais escuras, como nas fotos
_faixa = _nt.nodes.new('ShaderNodeMapRange'); _faixa.inputs['To Min'].default_value = 0.72; _faixa.inputs['To Max'].default_value = 1.05
_nt.links.new(_onda.outputs['Fac'], _faixa.inputs['Value'])
_mult = _nt.nodes.new('ShaderNodeMix'); _mult.data_type = 'RGBA'; _mult.blend_type = 'MULTIPLY'; _mult.inputs['Factor'].default_value = 1.0
_cor = _bsdf.inputs['Base Color'].links[0].from_socket
_nt.links.new(_cor, _mult.inputs['A']); _nt.links.new(_faixa.outputs['Result'], _mult.inputs['B'])
_nt.links.new(_mult.outputs['Result'], _bsdf.inputs['Base Color'])
M['agua'].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.8
def objeto(nome, x, y, z, **kw):
    return importar_objeto(nome, x, y, z, pai=giro, **kw)


L = Lote('casa')
cx = lambda m, x1, x2, z1, z2, y1, y2: L.caixa(M[m], x1, x2, z1, z2, y1, y2)


# ───────── Paredes com vãos ─────────
def muro(x1, y1, x2, y2, z1, z2, vaos=(), mat='reboco', mat_int=None, esp=T):
    """Parede de (x1,y1) a (x2,y2) (eixos alinhados). vaos = (de, ate, peitoril, verga, tipo) em metros
    contados a partir do ponto inicial. Tipos: 'v' vidro, 'j' janela, 'p' porta (vazia), 'e' vidro até o teto, 'P' porta preta fechada, 'M' porta de madeira fechada."""
    horiz = abs(y2 - y1) < 1e-6
    a, b = (x1, x2) if horiz else (y1, y2)
    sentido = 1 if b >= a else -1
    comp = abs(b - a)
    fixo = y1 if horiz else x1

    def peca(t0, t1, za, zb, m=mat):
        if t1 - t0 < 0.005 or zb - za < 0.005: return
        p0, p1 = a + sentido * t0, a + sentido * t1
        lo, hi = sorted((p0, p1))
        if horiz: cx(m, lo, hi, za, zb, fixo - esp / 2, fixo + esp / 2)
        else: cx(m, fixo - esp / 2, fixo + esp / 2, za, zb, lo, hi)

    cortes = sorted(vaos); t = 0.0
    for de, ate, peit, verga, tipo in cortes:
        peca(t, de, z1, z2)
        if tipo == 'e': pass
        else:
            peca(de, ate, z1, z1 + peit)          # peitoril
            peca(de, ate, z1 + verga, z2)         # verga
        zi = z1 + (0 if tipo in ('v', 'e') else peit)
        zs = z2 if tipo == 'e' else z1 + verga
        if tipo in ('v', 'j', 'e'):
            p0, p1 = sorted((a + sentido * de, a + sentido * ate))
            if horiz:
                cx('vidro', p0, p1, zi, zs, fixo - 0.02, fixo + 0.02)
                for m in (p0, p1): cx('caixilho', m - 0.035, m + 0.035, zi, zs, fixo - 0.05, fixo + 0.05)
                cx('caixilho', p0, p1, zs - 0.06, zs, fixo - 0.05, fixo + 0.05); cx('caixilho', p0, p1, zi, zi + 0.05, fixo - 0.05, fixo + 0.05)
                n = int((p1 - p0) / 1.3)
                for k in range(1, n + 1): cx('caixilho', p0 + (p1 - p0) * k / (n + 1) - 0.025, p0 + (p1 - p0) * k / (n + 1) + 0.025, zi, zs, fixo - 0.045, fixo + 0.045)
            else:
                cx('vidro', fixo - 0.02, fixo + 0.02, zi, zs, p0, p1)
                for m in (p0, p1): cx('caixilho', fixo - 0.05, fixo + 0.05, zi, zs, m - 0.035, m + 0.035)
                cx('caixilho', fixo - 0.05, fixo + 0.05, zs - 0.06, zs, p0, p1); cx('caixilho', fixo - 0.05, fixo + 0.05, zi, zi + 0.05, p0, p1)
                n = int((p1 - p0) / 1.3)
                for k in range(1, n + 1): cx('caixilho', fixo - 0.045, fixo + 0.045, zi, zs, p0 + (p1 - p0) * k / (n + 1) - 0.025, p0 + (p1 - p0) * k / (n + 1) + 0.025)
        if tipo in ('P', 'M'):                    # folha fechada no meio da parede, com puxador dos dois lados
            p0, p1 = sorted((a + sentido * de, a + sentido * ate))
            m = 'porta' if tipo == 'P' else 'porta_mad'
            px = p1 - 0.08
            if horiz:
                cx(m, p0, p1, z1, z1 + verga, fixo - 0.02, fixo + 0.02)
                for d in (-1, 1): cx('metal', px - 0.012, px, z1 + 0.95, z1 + 1.13, min(fixo + d * 0.02, fixo + d * 0.045), max(fixo + d * 0.02, fixo + d * 0.045))
            else:
                cx(m, fixo - 0.02, fixo + 0.02, z1, z1 + verga, p0, p1)
                for d in (-1, 1): cx('metal', min(fixo + d * 0.02, fixo + d * 0.045), max(fixo + d * 0.02, fixo + d * 0.045), z1 + 0.95, z1 + 1.13, px - 0.012, px)
        t = ate
    peca(t, comp, z1, z2)


def laje(x1, x2, y1, y2, z1, z2, mat='concreto'):
    cx(mat, x1, x2, z1, z2, y1, y2)


def guarda(x1, y1, x2, y2, z0, h=1.1):
    """Guarda-corpo de vidro com corrimão preto."""
    horiz = abs(y2 - y1) < 1e-6
    lo, hi = sorted((x1, x2) if horiz else (y1, y2))
    f = y1 if horiz else x1
    if horiz:
        cx('guarda', lo, hi, z0, z0 + h, f - 0.01, f + 0.01); cx('caixilho', lo, hi, z0 + h - 0.04, z0 + h + 0.02, f - 0.03, f + 0.03)
    else:
        cx('guarda', f - 0.01, f + 0.01, z0, z0 + h, lo, hi); cx('caixilho', f - 0.03, f + 0.03, z0 + h - 0.04, z0 + h + 0.02, lo, hi)
    n = max(1, round((hi - lo) / 1.1))                         # montantes pretos (fotos)
    for k in range(n + 1):
        m = lo + (hi - lo) * k / n
        if horiz: cx('caixilho', m - 0.02, m + 0.02, z0, z0 + h, f - 0.03, f + 0.03)
        else: cx('caixilho', f - 0.03, f + 0.03, z0, z0 + h, m - 0.02, m + 0.02)


# ───────── Terreno, muros e piscina ─────────
cx('grama', -30, 44, -0.4, 0, -25, 37.5)                    # gramado do lote e arredores
cx('calcada', -30, 44, -0.4, 0.04, 35.2, 37.5)               # passeio
cx('concreto', -30, 44, -0.4, 0.06, 37.5, 37.7)              # meio-fio
cx('asfalto', -30, 44, -0.4, -0.02, 37.7, 45.0)              # rua
cx('grama', -30, 44, -0.4, 0, 45.0, 70)                      # lotes do outro lado da rua
cx('calcada', -30, 44, -0.4, 0.04, 45.0, 46.8)
# fundos e metade de trás das laterais: muro branco com cerca viva na frente (como nas fotos); a frente é aberta
cx('cerca', -0.1, 14.1, 0, 1.4, -0.5, 0.1)                  # cerca viva nos fundos e na metade de trás das laterais
cx('cerca', -0.1, 0.5, 0, 1.4, 0.1, 22.0); cx('cerca', 13.5, 14.1, 0, 1.4, 0.1, 22.0)
# canteiros com seixo branco ao longo da casa
cx('seixo', 1.25, 2.0, 0, 0.04, 13.4, 24.9); cx('seixo', 11.95, 12.7, 0, 0.04, 13.4, 27.4)
cx('terra', 9.7, 12.9, 0, 0.05, 27.5, 30.2); cx('terra', 0.3, 2.0, 0, 0.05, 25.0, 31.0)
# deck e piscina (7,00 x 3,30)
cx('deck', 2.05, 12.95, 0, 0.05, 2.6, 4.45); cx('deck', 2.05, 12.95, 0, 0.05, 8.05, 13.3)
cx('deck', 2.05, 4.6, 0, 0.05, 4.45, 8.05); cx('deck', 11.95, 12.95, 0, 0.05, 4.45, 8.05)
cx('deck', 11.95, 12.95, 0, 0.05, 13.3, 19.6)
cx('borda', 4.6, 11.95, 0.0, 0.08, 4.45, 4.6); cx('borda', 4.6, 11.95, 0.0, 0.08, 7.9, 8.05); cx('borda', 4.6, 4.77, 0.0, 0.08, 4.6, 7.9); cx('borda', 11.78, 11.95, 0.0, 0.08, 4.6, 7.9)
cx('agua', 4.77, 11.78, -0.06, 0.02, 4.6, 7.9)
# calçada de entrada e acesso de veículos
cx('calcada', 2.05, 7.5, 0, 0.1, 30.05, 35)
for i in range(6):                                           # degraus da entrada com LED sob o bocel (foto da fachada)
    cx('calcada', 8.0 + 0.0, 9.6, 0.05 * i, 0.05 * i + 0.06, 30.4 - i * 0.55 + 1.7, 30.4 - i * 0.55 + 2.2)
    cx('luz', 8.05, 9.55, 0.05 * i - 0.005, 0.05 * i + 0.005, 30.4 - i * 0.55 + 2.2, 30.4 - i * 0.55 + 2.21)
cx('calcada', 7.71, 9.29, 0, 0.1, 29.0, 34.8)                # 1 cm para dentro dos degraus: face no mesmo plano piscava

# ───────── Térreo ─────────
Z1, Z2 = PISO0, LAJE_B
cx('concreto', X0 + 0.01, X1, 0, PISO0 - 0.02, 13.3, 27.35)                # base (1 cm atrás da parede de pedra)
cx('piso', X0 + 0.1, X1 - 0.1, PISO0 - 0.03, PISO0, 13.35, 27.3)
cx('concreto', X0 + 0.01, 7.66, 0, 0.12, 24.99, 30.04)                     # abrigo (atrás da pedra e dos pilares)
cx('piso', 7.7, 9.3, 0.1, PISO0, 27.3, 29.0)                                # entrada: começa onde o piso da casa termina
for i in range(3): cx('concreto', 7.7, 9.3, 0, 0.15 * (i + 1), 29.0 + 0.45 * (2 - i), 29.0 + 0.45 * (3 - i) + 0.0)

# fachada dos fundos (varanda / cozinha) y = 13,3
muro(2.05, 13.3, 4.6, 13.3, Z1, Z2)
muro(4.6, 13.3, 11.78, 13.3, Z1, Z2, vaos=[(0.45, 6.75, 0, 2.4, 'v')])
cx('pedra', 11.95, 12.0, Z1, Z2, 13.2, 14.3)
# lado direito x = 11,87
muro(11.87, 13.3, 11.87, 27.35, Z1, Z2,
     vaos=[(1.0, 3.55, 0, 2.4, 'v'), (8.2, 9.8, 0, 2.9, 'v'), (11.0, 13.9, 0, 3.0, 'v')], esp=T)
cx('pedra', 11.95, 12.0, Z1, Z2, 17.4, 21.5)
# lado esquerdo x = 2,14
muro(2.14, 13.3, 2.14, 19.95, Z1, Z2, vaos=[(1.2, 2.2, 1.5, 2.1, 'j'), (5.6, 6.9, 0.8, 2.2, 'j')])
muro(3.3, 19.95, 3.3, 24.99, Z1, Z2, vaos=[(0.35, 1.75, 0, 2.15, 'v'), (2.7, 4.2, 0.9, 2.1, 'j')])   # porta da lavanderia para o jardim
# divisórias internas
for (a, b, c, d_) in [(3.7, 13.3, 3.7, 18.4), (2.14, 16.19, 3.7, 16.19), (2.14, 18.4, 6.55, 18.4), (3.3, 19.98, 6.55, 19.98),
                      (3.3, 21.8, 6.55, 21.8), (3.3, 24.99, 6.55, 24.99)]:
    muro(a, b, c, d_, Z1, Z2, mat='parede_int')
muro(6.5, 18.4, 6.5, 24.99, Z1, Z2, vaos=[(0.4, 1.2, 0, 2.1, 'P'), (1.55, 2.35, 0, 2.1, 'P'), (4.0, 4.8, 0, 2.1, 'P')], mat='parede_int')
muro(7.66, 18.4, 7.66, 26.85, Z1, Z2, mat='parede_int')
muro(7.7, 26.85, 9.2, 26.85, Z1, Z2, vaos=[(0.05, 1.45, 0, 2.8, 'p')], mat='parede_int')
cx('ripado', 7.7, 9.2, Z1, Z1 + 2.8, 26.78, 26.82)                          # porta pivotante em madeira
cx('ripado', 7.7, 9.2, Z1 + 2.8, LAJE_B, 26.935, 26.97)                       # bandeira em ripado sobre a porta
L.barra(M['preto'], (9.0, Z1 + 0.9, 26.75), (9.0, Z1 + 1.9, 26.75), 0.015)   # puxador
cx('caixilho', 9.2, 9.48, Z1, Z2, 26.85, 27.4)
muro(9.48, 27.35, 11.95, 27.35, Z1, Z2, vaos=[(0.0, 2.4, 0, 6.2, 'e')])     # vidro duplo pé-direito da escada
# pilares do abrigo
cx('pedra', 2.05, 2.4, 0, LAJE_B, 25.0, 25.35); cx('pedra', 2.05, 2.4, 0, LAJE_B, 29.7, 30.05)
cx('pedra', 7.45, 7.8, 0, LAJE_B, 29.7, 30.05); cx('pedra', 7.5, 7.8, 0, LAJE_B, 24.99, 25.35)
cx('pedra', 2.05, 2.4, 0, LAJE_B, 25.35, 29.7)                               # parede de pedra lateral do abrigo
cx('ripado', 2.4, 7.5, 0.12, LAJE_B, 25.075, 25.115)                          # fundo do abrigo todo em ripado (foto)
cx('pedra', 11.95, 12.05, Z1, LAJE_B + 3.0, 27.1, 27.45)

# ───────── Lajes ─────────
laje(X0, 3.3, 13.3, 25.0, LAJE_B, LAJE_T)                             # telhado dos banheiros (esquerda)
laje(3.3, X1, 13.3, 20.2, LAJE_B, LAJE_T)                                    # piso superior ao fundo
laje(3.3, 7.65, 20.2, 25.0, LAJE_B, LAJE_T)
laje(X0, 7.65, 25.0, 29.85, LAJE_B, LAJE_T)                                  # sobre o abrigo (a borda é a faixa de concreto)
laje(7.65, 9.6, 25.4, 29.85, LAJE_B, LAJE_T)                                 # cobertura do hall (o resto é vazio da sala)
# faixa sobre a varanda/deck dos fundos (sacada 01)
laje(3.3, 11.95, 11.05, 13.3, LAJE_B, LAJE_T)

# ───────── Piso superior ─────────
S1, S2 = LAJE_T, FORRO2
muro(3.3, 13.45, 3.3, 28.0, S1, S2, vaos=[(5.4, 6.5, 0.9, 2.3, 'j'), (7.3, 9.1, 0.5, 2.4, 'j'), (9.4, 10.6, 1.4, 2.5, 'j'), (11.9, 13.4, 1.7, 2.5, 'j'),
                                          (15.5, 16.1, 1.7, 2.5, 'j')])
muro(3.3, 15.0, 4.55, 15.0, S1, S2)
muro(4.55, 15.0, 8.66, 15.0, S1, S2, vaos=[(0.1, 4.1, 0, 2.5, 'v')])
muro(8.66, 15.0, 9.9, 15.0, S1, S2)
cx('pedra', 3.35, 4.6, S1, TETO + 1.2, 13.5, 15.0)                           # torre da churrasqueira
muro(9.9, 13.9, 9.9, 20.2, S1, S2, vaos=[(2.4, 3.3, 0, 2.1, 'p')])
muro(9.9, 13.9, 11.87, 13.9, S1, S2, vaos=[(0.3, 1.9, 0.6, 2.3, 'j')])
muro(11.87, 13.9, 11.87, 20.2, S1, S2)
muro(9.9, 20.2, 11.87, 20.2, S1, S2)
muro(3.3, 18.4, 6.5, 18.4, S1, S2, mat='parede_int2')
muro(3.3, 19.98, 6.5, 19.98, S1, S2, vaos=[(1.2, 2.0, 0, 2.1, 'p')], mat='parede_int2')
muro(3.3, 23.4, 6.5, 23.4, S1, S2, mat='parede_int2')
muro(3.3, 24.97, 6.5, 24.97, S1, S2, vaos=[(0.4, 1.1, 0, 2.1, 'p')], mat='parede_int2')
muro(6.5, 18.4, 6.5, 25.0, S1, S2, vaos=[(1.7, 2.6, 0, 2.1, 'M'), (3.2, 4.1, 0, 2.1, 'M'), (4.7, 5.5, 0, 2.1, 'M')], mat='parede_int2')
muro(7.65, 20.0, 9.9, 20.0, S1, S2, mat='parede_int2')
muro(7.65, 21.2, 7.65, 28.0, S1, S2, mat='parede_int2')                     # lado do pé-direito duplo: liso, como a planta e a foto (antes tinha uma porta de madeira para o vazio)
cx('parede_int2', 7.65, 7.74, LAJE_B, S1, 21.27, 25.4)                       # cobre a borda da laje entre a parede do térreo e a de cima (era uma faixa de concreto)
muro(3.3, 28.0, 4.25, 28.0, S1, S2)
muro(4.25, 28.0, 6.87, 28.0, S1, S2, vaos=[(0.0, 2.62, 0, 2.3, 'v')])
muro(6.87, 28.0, 7.65, 28.0, S1, S2)
# vidro do vazio da sala (pé-direito duplo) continua no pavimento de cima: desce até o topo da parede do térreo
# (no vazio não há laje; antes ficava um vão aberto de 20 cm) com travessa preta na altura do piso
cx('vidro', 11.86, 11.89, LAJE_B, S2, 20.2, 27.3); cx('caixilho', 11.83, 11.92, LAJE_B, S2, 24.6, 24.7); cx('caixilho', 11.83, 11.92, LAJE_B, S2, 22.4, 22.5)
cx('caixilho', 11.81, 11.93, LAJE_B - 0.05, LAJE_B + 0.05, 20.2, 27.3)
cx('vidro', 9.6, 11.9, LAJE_B, S2, 27.33, 27.37)
for xx in (9.6, 10.8, 11.9): cx('caixilho', xx - 0.04, xx + 0.04, LAJE_B, S2, 27.3, 27.4)
cx('caixilho', 9.6, 11.9, LAJE_B - 0.05, LAJE_B + 0.05, 27.29, 27.41)
# fachada: coluna em ripado entre a sacada e o vidro da escada, com arandelas; suíte 03 revestida em ripado
cx('ripado', 7.65, 9.56, S1, S2, 27.28, 27.45)
for xx in (8.15, 9.05):
    cx('preto', xx - 0.05, xx + 0.05, S1 + 1.0, S1 + 1.35, 27.45, 27.53); cx('luz', xx - 0.03, xx + 0.03, S1 + 0.98, S1 + 1.0, 27.47, 27.52)
    cx('luz', xx - 0.03, xx + 0.03, S1 + 1.35, S1 + 1.37, 27.47, 27.52)
cx('ripado', 3.3, 4.25, S1, S2, 28.085, 28.125); cx('ripado', 6.87, 7.65, S1, S2, 28.085, 28.125)
cx('ripado', 4.25, 6.87, S1 + 2.5, S2, 28.085, 28.125)
cx('piso2', 7.7, 9.6, S1, S1 + 0.02, 25.45, 27.25); guarda(7.65, 25.42, 9.6, 25.42, S1)

# sacadas
guarda(3.3, 11.1, 11.95, 11.1, S1); guarda(11.95, 11.1, 11.95, 13.9, S1); guarda(3.3, 11.1, 3.3, 13.45, S1)
guarda(3.0, 28.0, 3.0, 30.0, S1); guarda(3.0, 30.0, 7.65, 30.0, S1); guarda(7.65, 28.0, 7.65, 30.0, S1)
guarda(7.65, 21.25, 10.6, 21.25, S1); guarda(10.6, 20.2, 10.6, 21.25, S1)      # borda do vazio / corredor

# cobertura (laje plana com beiral): laje e forro por dentro do beiral (as bordas no mesmo plano piscavam)
laje(2.82, 12.23, 11.22, 30.23, FORRO2, TETO, mat='concreto')
cx('forro', 2.82, 12.23, FORRO2 - 0.04, FORRO2 + 0.02, 11.22, 30.23)
# beiral grosso de concreto aparente em todo o contorno (fotos), mais a platibanda; os lados não repetem os cantos
for (a, b, c, d_) in [(2.6, 12.45, 11.0, 11.22), (2.6, 12.45, 30.23, 30.45), (2.6, 2.82, 11.22, 30.23), (12.23, 12.45, 11.22, 30.23)]:
    cx('concreto', a, b, FORRO2 - 0.28, TETO + 0.22, c, d_)
# faixa grossa na borda da laje do térreo (frente, fundos e lateral): 1,5 cm para fora da laje, dos pilares e do forro,
# que antes ficavam no mesmo plano e piscavam entre os andares
F = 0.015
cx('concreto', X0 - F, 9.6 + F, LAJE_B - 0.22, LAJE_T + 0.05, 29.85, 30.05 + F)
cx('concreto', 3.3 - F, 11.95 + F, LAJE_B - 0.22, LAJE_T + 0.05, 11.05 - F, 11.25)
cx('concreto', 11.75, 11.95 + F, LAJE_B - 0.22, LAJE_T + 0.05, 11.25, 13.3)
# spots de sobrepor no beiral e sob a laje da garagem (acesos, como nas fotos)
for xx in [3.2 + 1.05 * k for k in range(9)]:
    cil_pt = (xx, 29.9)
    L.cilindro(M['preto'], xx, FORRO2 - 0.15, FORRO2 - 0.04, 29.85, 0.05, 16); L.cilindro(M['luz'], xx, FORRO2 - 0.155, FORRO2 - 0.15, 29.85, 0.035, 16)
    L.cilindro(M['preto'], xx, FORRO2 - 0.15, FORRO2 - 0.04, 11.6, 0.05, 16); L.cilindro(M['luz'], xx, FORRO2 - 0.155, FORRO2 - 0.15, 11.6, 0.035, 16)
for xx in (3.0, 4.6, 6.2):
    L.cilindro(M['preto'], xx, LAJE_B - 0.12, LAJE_B, 29.4, 0.05, 16); L.cilindro(M['luz'], xx, LAJE_B - 0.125, LAJE_B - 0.12, 29.4, 0.035, 16)
cx('branco', 5.0, 7.0, TETO + 0.02, TETO + 1.2, 18.5, 21.5)                   # caixa d'água / chaminé

# pisos internos do superior (porcelanato)
cx('piso2', 3.4, 11.8, S1, S1 + 0.02, 15.1, 20.1); cx('piso2', 3.4, 7.6, S1, S1 + 0.02, 20.1, 28.0); cx('piso2', 7.7, 10.59, S1, S1 + 0.02, 20.2, 21.24)
# laje da passarela do mezanino (até o guarda-corpo da escada): branca como o forro, com a face de baixo no plano do
# forro do térreo (interior.py: TZ = LAJE_B − 0,06). Antes só havia o piso de 2 cm até x 9,6 e o vão aparecia na escada
cx('forro', 7.65, 10.62, LAJE_B - 0.06, LAJE_T, 20.2, 21.27)

# ───────── Escada de madeira ─────────
N_A, N_B = 5, 13
rise = (LAJE_T - PISO0) / (N_A + N_B + 1)
zz = PISO0
for i in range(N_A):                                       # lance 1: de oeste para leste
    zt = PISO0 + rise * (i + 1)
    cx('branco', 9.6 + i * 0.28, 9.6 + (i + 1) * 0.28, PISO0, zt - 0.04, 24.6, 25.7)
    cx('degrau', 9.55 + i * 0.28, 9.6 + (i + 1) * 0.28, zt - 0.04, zt, 24.6, 25.7)
zl = PISO0 + rise * (N_A + 1)
cx('branco', 11.0, 11.8, PISO0, zl - 0.04, 24.6, 25.7); cx('degrau', 11.0, 11.8, zl - 0.04, zl, 24.6, 25.7)
for k in range(N_B):                                       # lance 2: para o fundo
    zt = zl + rise * (k + 1); y_b = 24.6 - k * 0.32
    # escada vazada: só o "dente" branco sob cada degrau (deixa a parede da TV e o nicho embaixo, como na foto)
    cx('branco', 10.7, 11.8, max(PISO0, zt - 0.04 - 0.3), zt - 0.04, y_b - 0.32, y_b); cx('degrau', 10.7, 11.8, zt - 0.04, zt, y_b - 0.34, y_b)
# corrimão preto: duas linhas de barras (como nas imagens) e montantes a cada degrau
def corrimao(pts, h=0.95):
    for (a, b) in zip(pts[:-1], pts[1:]):
        for k in (0.0, 0.5):
            L.barra(M['caixilho'], (a[0], a[1] + h - k * 0.5, a[2]), (b[0], b[1] + h - k * 0.5, b[2]), 0.018)
    for p in pts:
        L.barra(M['caixilho'], (p[0], p[1], p[2]), (p[0], p[1] + h, p[2]), 0.016)
zA = lambda i: PISO0 + rise * (i + 1)
corrimao([(9.6 + i * 0.28, zA(i) - 0.0, 25.72) for i in range(N_A)] + [(11.0, zl, 25.72), (11.78, zl, 25.72)])
corrimao([(11.78, zl, 25.72), (11.78, zl, 24.6)] + [(10.68, zl + rise * (k + 1), 24.6 - k * 0.32 - 0.16) for k in range(N_B)] + [(10.68, LAJE_T, 20.3)])

# ───────── Quadros (imagem única esticada na moldura) ─────────
def quadro(nome, x1, x2, z1, z2, y1, y2, luz=0.0):
    import bmesh as _bm
    me = bpy.data.meshes.new('q_' + nome); bm = _bm.new()
    vs = _bm.ops.create_cube(bm, size=1.0, calc_uvs=True)['verts']
    _bm.ops.scale(bm, vec=(x2 - x1, y2 - y1, z2 - z1), verts=vs)
    _bm.ops.translate(bm, vec=((x1 + x2) / 2, -(y1 + y2) / 2, (z1 + z2) / 2), verts=vs)
    bm.to_mesh(me); bm.free()
    mat = bpy.data.materials.new('arte_' + nome); mat.use_nodes = True
    nt = mat.node_tree; nt.nodes.clear()
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled'); saida = nt.nodes.new('ShaderNodeOutputMaterial'); img = nt.nodes.new('ShaderNodeTexImage')
    img.image = bpy.data.images.load(os.path.join(TEXTURAS, nome + '.png'), check_existing=True)
    nt.links.new(img.outputs['Color'], bsdf.inputs['Base Color']); nt.links.new(bsdf.outputs[0], saida.inputs['Surface'])
    bsdf.inputs['Roughness'].default_value = 0.7
    if luz:                                                   # tela de TV ligada
        nt.links.new(img.outputs['Color'], bsdf.inputs['Emission Color']); bsdf.inputs['Emission Strength'].default_value = luz
    me.materials.append(mat)
    ob = bpy.data.objects.new('quadro_' + nome, me); cena.collection.objects.link(ob); ob.parent = giro
    return ob


# ───────── Ambientação (mobília, forros, luzes) ─────────
from interior import ambientar
ambientar(cx, L, M, PISO0, LAJE_B, LAJE_T, FORRO2, objeto=objeto, modelos=MODELOS, quadro=quadro)

# ───────── Paisagismo ─────────
SOL = (-0.75, -0.6, 0.43)                                    # direção do sol (Blender): fim de tarde, frente-oeste
_tem = lambda n: os.path.exists(os.path.join(MODELOS, n + '.glb'))
# árvores 3D do Poly Haven (CC0), preparadas por blender/arvores3d.py: no bake só fazem a sombra; no site vêm de
# img/3d/arvores3d.glb com a luz gravada nos vértices. (variante, x, y, altura em m, espelho). Espelho = reflexo no plano
# vertical do sol: outra silhueta com o mesmo lado iluminado (a luz da variante foi gravada nessa posição, sem giro).
ARVORES3D = [('copa', -6.0, 33.0, 7.0, 0), ('oliveira', 17.5, 31.5, 6.5, 1), ('retorcida', 2.5, -3.5, 5.0, 0), ('copa', 12.9, 1.0, 6.5, 1),
             ('oliveira', -4.8, 14.5, 7.0, 0), ('retorcida', -5.5, 24.0, 5.5, 1), ('oliveira', 18.5, 12.0, 7.0, 1), ('copa', 18.0, 22.0, 6.5, 0),
             ('oliveira', 5.0, -7.5, 7.0, 1), ('copa', -7.0, -3.0, 7.0, 1), ('retorcida', 16.5, -4.0, 5.0, 0), ('jacaranda', 30.0, 32.0, 10.0, 0),
             ('jacaranda', -16.0, 50.0, 9.5, 1), ('oliveira', 9.0, 49.5, 6.5, 0), ('copa', 24.0, 51.0, 7.0, 1),
             ('moita_g', -3.5, 6.0, 2.6, 0), ('moita_m', 16.5, 5.0, 2.2, 1), ('arbusto_a', -2.5, 29.0, 1.8, 0), ('arbusto_b', 16.0, 27.0, 1.6, 1),
             ('moita_m', 21.0, 17.0, 2.4, 0), ('moita_g', -9.0, 19.0, 2.8, 1)]
# entorno em bosquetes (versões leves _l); na órbita do site somem quando ficam entre a câmera e a casa
ENTORNO3D = [('jacaranda', -2.0, -20.0, 10.0, 0), ('oliveira_l', 10.0, -17.0, 7.5, 1), ('copa_l', 19.0, -13.0, 7.5, 0),
             ('retorcida_l', -12.0, -12.0, 5.5, 1), ('copa_l', 27.0, -4.0, 7.5, 1), ('oliveira_l', 4.0, -23.0, 7.0, 0), ('copa_l', 15.0, -22.0, 7.0, 1),
             ('oliveira_l', -17.0, 5.0, 7.5, 0), ('copa_l', -20.0, 16.0, 7.5, 1), ('retorcida_l', -16.0, 27.0, 5.5, 0),
             ('oliveira_l', -24.0, 34.0, 7.0, 1), ('copa_l', -27.0, 0.0, 7.0, 0), ('oliveira_l', 28.0, 8.0, 7.5, 0), ('copa_l', 31.0, 19.0, 7.0, 1),
             ('retorcida_l', 26.0, 25.0, 5.5, 1), ('copa_l', 36.0, 2.0, 7.0, 0), ('copa_l', -3.0, 56.0, 7.0, 1), ('retorcida_l', 17.0, 57.0, 5.5, 0),
             ('oliveira_l', 36.0, 53.0, 7.0, 1), ('copa_l', -27.0, 55.0, 7.0, 0),
             ('arbusto_a', 8.5, -12.0, 1.9, 1), ('moita_g', 22.0, -8.0, 2.8, 0), ('moita_m', -14.0, -4.0, 2.4, 1), ('arbusto_b', -19.0, 22.0, 1.8, 0),
             ('moita_g', 29.0, 14.0, 2.6, 1), ('arbusto_a', 5.0, -22.0, 1.8, 0)]
_glb_arv = os.path.join(RAIZ, 'blender', 'export', 'arvores3d.glb')
if os.path.exists(_glb_arv):
    from mathutils import Matrix
    _d = Vector((SOL[0], SOL[1])).normalized(); _n = Vector((-_d.y, _d.x))
    ESPELHO_SOL = Matrix(((1 - 2 * _n.x * _n.x, -2 * _n.x * _n.y, 0, 0), (-2 * _n.x * _n.y, 1 - 2 * _n.y * _n.y, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))
    _antes = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=_glb_arv)
    _novos = [o for o in bpy.data.objects if o not in _antes]
    _modelo = {o.name.split('.')[0]: o.data for o in _novos if o.type == 'MESH'}
    _alt = json.load(open(os.path.join(RAIZ, 'img', '3d', 'arvores3d.json')))
    for o in _novos: bpy.data.objects.remove(o)                # os modelos ficam na origem: só as cópias posicionadas ficam
    for _v, _x, _y, _h, _e in ARVORES3D + ENTORNO3D:
        _ob = bpy.data.objects.new('arvore3d', _modelo[_v]); cena.collection.objects.link(_ob)
        _ob.matrix_world = Matrix.Translation((_x, -_y, 0)) @ (ESPELHO_SOL if _e else Matrix()) @ Matrix.Scale(_h / _alt[_v]['h'], 4)
        _ob['sem_assar'] = True
if _tem('palmeira'):
    objeto('palmeira', -1.2, 26.5, 0.0, altura=5.5, rot=30); objeto('palmeira', 13.1, 10.4, 0.0, altura=5.0, rot=200)
# canteiros: arbustos tropicais, estrelícias e cordilines como nas fotos
_planta = lambda n, x, y, h, r: objeto(n, x, y, 0.0, altura=h, rot=r) if _tem(n) else None
for i in range(6): _planta('estrelicia' if i % 2 else 'arbusto', 9.95 + i * 0.5, 28.2 + 0.6 * (i % 3) * 0.5, 0.9 + 0.15 * (i % 3), 47 * i)
for i in range(5): _planta('arbusto' if i % 2 else 'estrelicia', 0.8 + (i % 2) * 0.5, 25.6 + i * 1.1, 0.95, 60 * i)
for y in (14.2, 16.6, 19.0, 21.4, 23.8): _planta('estrelicia', 1.45, y + 0.35 * (y < 15), 0.85, y * 40)   # sem entrar na parede; a 1ª desvia do balizador
for y in (14.0, 16.3, 18.6, 23.6, 26.0): _planta('arbusto' if y < 20 else 'estrelicia', 12.55, y, 0.9, y * 33)
for x, y in ((12.6, 11.9), (2.4, 12.6), (12.7, 3.0), (1.0, 9.0)): _planta('arbusto', x, y, 1.1, 70 * x)
# balizadores de jardim acesos
for x, y in [(1.15, 14.0), (1.15, 18.0), (1.15, 22.0), (12.85, 15.0), (12.85, 19.0), (12.85, 23.0), (12.85, 27.0), (10.0, 29.9), (12.5, 29.9), (0.4, 27.0)]:
    L.cilindro(M['preto'], x, 0, 0.5, y, 0.055, 12); L.cilindro(M['luz'], x, 0.42, 0.47, y, 0.05, 12)
    _lz = bpy.data.lights.new('baliza', 'POINT'); _lz.energy = 6; _lz.color = (1.0, 0.75, 0.5); _lz.shadow_soft_size = 0.05
    _ob = bpy.data.objects.new('baliza', _lz); cena.collection.objects.link(_ob); _ob.location = (x, -y, 0.45)
# arandelas e spots: luz de verdade nos pontos acesos da fachada (o brilho na parede vem daqui)
for x, y, z, w in [(8.15, 27.6, LAJE_T + 1.18, 18), (9.05, 27.6, LAJE_T + 1.18, 18), (2.56, 29.87, 2.38, 14), (7.29, 29.87, 2.38, 14)] \
        + [(3.2 + 1.05 * k, 29.85, FORRO2 - 0.25, 10) for k in range(9)] + [(3.2 + 1.05 * k, 11.6, FORRO2 - 0.25, 10) for k in range(9)] \
        + [(xx, 29.4, LAJE_B - 0.2, 12) for xx in (3.0, 4.6, 6.2)] + [(xx, 12.2, LAJE_B - 0.1, 10) for xx in (4.2, 5.9, 7.6, 9.3, 11.0)]:
    _lz = bpy.data.lights.new('arandela', 'POINT'); _lz.energy = w; _lz.color = (1.0, 0.72, 0.45); _lz.shadow_soft_size = 0.04
    _ob = bpy.data.objects.new('arandela', _lz); cena.collection.objects.link(_ob); _ob.location = (x, -y, z)
cx('preto', 2.4, 2.47, 2.25, 2.5, 29.8, 29.95); cx('preto', 7.38, 7.45, 2.25, 2.5, 29.8, 29.95)   # arandelas nos pilares de pedra

L.montar(pai=giro, chanfro=0.008, sem_chanfro={'grama', 'calcada', 'agua', 'folhagem', 'folhagem_clara', 'vidro', 'guarda_corpo', 'cortina', 'luz_interna', 'asfalto', 'terra', 'seixo', 'cerca_viva'})


# ───────── Câmera, sol, céu, render ─────────
def montar_cena(vista):
    ceu(cena, forca=1.0, zenite=(0.04, 0.13, 0.48), horizonte=(0.92, 0.78, 0.62), nuvens=0.7, meio=(0.2, 0.36, 0.68))
    sol(cena, SOL, forca=4.6, cor=(1.0, 0.76, 0.5))
    cena.render.film_transparent = False
    alvo = (7.0, -21.0, 3.2)
    if vista == 'frente': camera(cena, alvo, 10, 36, 32, -38)
    elif vista == 'fundo':
        alvo = (7.0, -17.0, 2.8); camera(cena, alvo, 14, 34, 32, 148)
    elif vista == 'alto': camera(cena, (7, -21, 0), 82, 46, 36, 0)
    elif vista == 'sala':
        cam = camera(cena, (10, -23, 3), 0, 1, 24, 0)
        cam.location = (3.9, -29.2, 5.2); cam.rotation_euler = (Vector((9.5, -23.0, 2.7)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    elif vista.startswith('cam:'):
        v = [float(t) for t in vista[4:].split(',')]
        cam = camera(cena, (0, 0, 0), 0, 1, v[6])
        cam.data.clip_start = 0.05
        cam.location = (v[0], -v[1], v[2]); cam.rotation_euler = (Vector((v[3], -v[4], v[5])) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    else: camera(cena, alvo, 12, 34, 32, 40)


if '--salvar' in args:
    montar_cena('frente'); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BL, 'casa.blend'))
elif '--lote' in args:
    # várias câmeras numa só montagem da cena: [[nome, x, y, z, alvo_x, alvo_y, alvo_z, lente], ...] (metros do terreno)
    lote = json.load(open(arg('--lote', '')))
    so_estas = arg('--so', '').split(',') if '--so' in args else None
    montar_cena('frente')
    tam = arg('--tamanho', 960)
    configurar_render(cena, arg('--amostras', 24), tam, int(tam * 0.5625)); cena.render.film_transparent = False
    cam = cena.camera; cam.data.clip_start = 0.05
    for nome, x, y, z, tx, ty, tz, lente in lote:
        if so_estas and nome not in so_estas: continue
        cam.data.lens = lente; cam.location = (x, -y, z)
        cam.rotation_euler = (Vector((tx, -ty, tz)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        cena.render.filepath = os.path.join(RENDER, 'lote_' + nome + '.png')
        bpy.ops.render.render(write_still=True); print('ok', nome, flush=True)
elif '--teste' in args:
    vista = arg('--vista', 'frente'); tam = arg('--tamanho', 1400)
    montar_cena(vista)
    configurar_render(cena, arg('--amostras', 48), tam, int(tam * arg('--proporcao', 0.5625)))
    cena.render.film_transparent = False
    cena.render.filepath = os.path.join(RENDER, 'teste_' + (arg('--nome', vista) if vista.startswith('cam:') else vista) + '.png')
    bpy.ops.render.render(write_still=True)
    print('ok', cena.render.filepath)
