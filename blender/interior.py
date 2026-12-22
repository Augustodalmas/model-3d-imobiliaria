"""Ambientação da casa: mobília, marcenaria, forros, luzes e objetos de decoração.

Cada cômodo segue as fotos de apresentação do cliente (WhatsApp de 2026-12-17) dentro da planta aprovada:
sala com lareira em mármore, TV e ripado iluminado; cozinha com ilha de nogueira e churrasqueira em pedra clara;
jantar com tampo de vidro e cadeiras brancas com palhinha; lavanderia em fendi; suíte 01 com closet de vidro
iluminado; banheiro em mármore com louças pretas; suíte 03 com cabeceira estofada, TV e cortinas.

Importado por casa.py. Recebe cx (caixa por material), L (lote), M (materiais) e os níveis.
Coordenadas em metros do terreno (x direita, y para baixo = da piscina para a rua), z = altura.
"""
import math
import bpy
import os


def ambientar(cx, L, M, PISO0, LAJE_B, LAJE_T, FORRO2, objeto=None, modelos='', quadro=None):
    import bpy
    Z0, S0 = PISO0, LAJE_T
    FZ = LAJE_B - 0.01            # face de baixo da laje do térreo
    TZ = FZ - 0.05                # teto do térreo (face do forro de gesso)
    TS = FORRO2 - 0.04            # teto do superior
    tem = lambda n: objeto is not None and os.path.exists(os.path.join(modelos, n + '.glb'))

    def cil(mat, x, y, z1, z2, r, lados=28):
        L.cilindro(M[mat], x, z1, z2, y, r, lados)

    def rot_para(x, y, tx, ty):
        """Giro (graus) que faz um objeto do TRELLIS em (x, y) olhar para (tx, ty)."""
        bx, by = tx - x, -(ty - y)
        return math.degrees(math.atan2(bx, -by))

    def obj(nome, x, y, z, reserva=None, **kw):
        if tem(nome): return objeto(nome, x, y, z, **kw)
        if reserva: reserva()

    # ───────── Peças pequenas de decoração ─────────
    def livros(x, y, z, n=3, giro=0):
        cores = ('branco', 'cama', 'tapete', 'madeira', 'cinza')
        h = z
        for i in range(n):
            a, b = (0.15, 0.11) if giro == 0 else (0.11, 0.15)
            e = 0.028 + 0.01 * (i % 2)
            cx(cores[(i + int(x * 7)) % len(cores)], x - a, x + a, h, h + e, y - b, y + b)
            h += e
        return h

    def vela(x, y, z):
        cil('vidro_fosco', x, y, z, z + 0.012, 0.05, 16)
        cil('luz', x, y, z + 0.012, z + 0.07, 0.035, 16)

    def tigela(x, y, z, r=0.15, mat='dourado'):
        cil(mat, x, y, z, z + 0.05, r, 24)

    def vaso(x, y, z0, h=0.9, r=0.35, mat='folha', alt=None):
        """alt = altura do modelo em metros (prateleira e bancada pedem planta menor; a copa mede ~0,8 da altura)."""
        if tem('planta'):
            objeto('planta', x, y, z0, altura=alt or max(0.5, h + 0.5), rot=(x * 37 + y * 11) % 360); return
        cil('branco', x, y, z0, z0 + 0.4, 0.17)
        L.esfera(M[mat], x, z0 + 0.4 + h * 0.5, y, r, achatar=1.4, sub=2)

    def flores(x, y, z, h=0.45):
        if tem('flores'): objeto('flores', x, y, z, altura=h, rot=(x * 53) % 360)
        else:
            cil('vidro_fosco', x, y, z, z + h * 0.45, 0.1, 20); L.esfera(M['cama'], x, z + h * 0.7, y, h * 0.32, sub=2)

    def luminaria(x, y, z, h=0.45):
        if tem('luminaria'): objeto('luminaria', x, y, z, altura=h, rot=(y * 41) % 360)
        else: cil('dourado', x, y, z, z + h * 0.7, 0.025, 12); L.esfera(M['dourado'], x, z + h * 0.8, y, h * 0.3, achatar=0.6)
        L.esfera(M['luz'], x, z + h * 0.62, y, 0.05, sub=1)          # lâmpada acesa sob a cúpula

    def orquidea(x, y, z, alt=0.5):
        obj('orquidea', x, y, z, altura=alt, rot=(x * 61) % 360, reserva=lambda: vaso(x, y, z, 0.3, 0.15, 'folha2'))

    def spot(x, y, z):
        """Spot quadrado embutido no forro, aceso."""
        cx('preto', x - 0.075, x + 0.075, z - 0.006, z, y - 0.075, y + 0.075)
        cx('luz', x - 0.055, x + 0.055, z - 0.012, z - 0.005, y - 0.055, y + 0.055)

    def sanca(x1, x2, y1, y2, z):
        """Fita de LED no encontro do teto com a parede (contorno do cômodo)."""
        e = 0.03
        cx('luz', x1, x2, z - 0.02, z, y1, y1 + e); cx('luz', x1, x2, z - 0.02, z, y2 - e, y2)
        cx('luz', x1, x1 + e, z - 0.02, z, y1, y2); cx('luz', x2 - e, x2, z - 0.02, z, y1, y2)

    def cortina(x1, y1, x2, y2, z1, z2, trilho=True):
        L.cortina(M['cortina'], x1, y1, x2, y2, z1 + 0.01, z2)
        if trilho:
            if abs(y2 - y1) < 1e-6: cx('preto', min(x1, x2), max(x1, x2), z2, z2 + 0.03, y1 - 0.02, y1 + 0.02)
            else: cx('preto', x1 - 0.02, x1 + 0.02, z2, z2 + 0.03, min(y1, y2), max(y1, y2))

    def tapete(x1, x2, y1, y2, z):
        cx('tapete', x1, x2, z, z + 0.018, y1, y2)

    def cabeceira(x, y1, y2, z0, lado=1, altura=2.5, parede='x'):
        """Cabeceira estofada em painéis verticais, ripas nas pontas e LED em cima (fotos das suítes).
        x = face da parede; lado = +1 cresce para +x (parede a oeste), -1 para -x.
        parede='y': a parede corre em x (x vira a face em y e y1, y2 viram os limites em x)."""
        c = cx if parede == 'x' else (lambda m, a1, a2, z1, z2, b1, b2: cx(m, b1, b2, z1, z2, a1, a2))
        e = 0.07 * lado
        c('ripado', x, x + 0.04 * lado, z0, z0 + altura + 0.06, y1, y1 + 0.24)
        c('ripado', x, x + 0.04 * lado, z0, z0 + altura + 0.06, y2 - 0.24, y2)
        a, b = y1 + 0.26, y2 - 0.26
        n = max(2, round((b - a) / 0.6))
        for i in range(n):
            ya, yb = a + (b - a) * i / n + 0.006, a + (b - a) * (i + 1) / n - 0.006
            c('estofado', x, x + e, z0 + 0.25, z0 + altura, ya, yb)
        c('laca', x, x + 0.16 * lado, z0 + altura, z0 + altura + 0.05, a, b)            # aba da sanca
        c('luz', x + 0.01 * lado, x + 0.15 * lado, z0 + altura - 0.006, z0 + altura, a + 0.02, b - 0.02)
        c('luz', x + 0.075 * lado, x + 0.085 * lado, z0 + 0.25, z0 + altura, y1 + 0.245, y1 + 0.255)
        c('luz', x + 0.075 * lado, x + 0.085 * lado, z0 + 0.25, z0 + altura, y2 - 0.255, y2 - 0.245)

    def cama(xc, yc, z0, comp=2.3, giro=90, roupa='cama'):
        if tem('cama'): objeto('cama', xc, yc, z0, comprimento=comp, rot=giro); return
        cx('madeira', xc - comp / 2, xc + comp / 2, z0, z0 + 0.3, yc - 0.9, yc + 0.9)
        cx(roupa, xc - comp / 2 + 0.1, xc + comp / 2, z0 + 0.3, z0 + 0.55, yc - 0.9, yc + 0.9)

    # ───────── Luz de ambiente (invisível na câmera, faz o papel dos spots e da luz rebatida) ─────────
    def ambiente(x, y, z, w, d, watts=120, cor=(1.0, 0.74, 0.5)):
        dados = bpy.data.lights.new('amb', 'AREA'); dados.shape = 'RECTANGLE'; dados.size = w; dados.size_y = d
        dados.energy = watts * 0.8; dados.color = cor
        ob = bpy.data.objects.new('amb', dados); bpy.context.scene.collection.objects.link(ob)
        ob.location = (x, -y, z); ob.rotation_euler = (0, 0, 0)   # emite para baixo
        ob.visible_camera = False

    def ponto(x, y, z, watts=25, raio=0.05, cor=(1.0, 0.72, 0.45)):
        dados = bpy.data.lights.new('pt', 'POINT'); dados.energy = watts; dados.color = cor
        dados.shadow_soft_size = raio
        ob = bpy.data.objects.new('pt', dados); bpy.context.scene.collection.objects.link(ob)
        ob.location = (x, -y, z); ob.visible_camera = False

    for x, y, w, d, wt in [(5.2, 15.8, 3.0, 3.2, 170), (9.6, 15.9, 3.0, 3.0, 170), (9.7, 19.6, 3.0, 2.4, 150),
                           (4.9, 20.9, 2.4, 1.5, 90), (4.9, 23.4, 2.6, 2.6, 110), (4.6, 27.5, 3.0, 3.0, 110), (8.4, 28.0, 1.2, 1.5, 50),
                           (4.9, 19.2, 2.4, 1.2, 50), (2.9, 15.0, 1.2, 2.5, 50)]:
        ambiente(x, y, TZ - 0.06, w, d, wt)
    for x, y, w, d, wt in [(9.2, 23.3, 3.0, 4.0, 260)]:                       # vazio da sala (pé-direito duplo)
        ambiente(x, y, TS - 0.06, w, d, wt)
    for x, y, w, d, wt in [(5.4, 16.6, 3.6, 2.8, 150), (8.4, 18.6, 2.4, 2.4, 90), (10.9, 17.0, 1.5, 5.0, 130), (4.9, 21.7, 2.6, 2.8, 110),
                           (5.4, 26.5, 3.4, 2.4, 120), (7.1, 22.5, 0.9, 4.0, 50), (4.9, 19.2, 2.6, 1.2, 40), (4.9, 24.2, 2.6, 1.2, 40)]:
        ambiente(x, y, TS - 0.06, w, d, wt)

    # ───────── Forros (gesso) sob a laje e spots ─────────
    # o forro do abrigo começa na face interna da parede de pedra (antes a borda dele aparecia no mesmo plano da pedra)
    for x1, x2, y1, y2 in [(2.2, 11.8, 13.4, 20.2), (3.4, 7.6, 20.2, 25.0), (2.4, 7.65, 25.0, 30.05), (7.65, 9.6, 25.4, 30.05)]:
        cx('forro', x1, x2, TZ, FZ, y1, y2)
    spots_t = [(x, y) for x in (5.0, 6.3, 7.6) for y in (14.3, 15.9, 17.5)] + [(x, y) for x in (9.0, 10.4) for y in (14.3, 15.9, 17.5)] \
        + [(8.6, 19.0), (10.2, 19.0), (11.2, 19.0)] + [(2.9, 14.6), (2.9, 17.3), (4.9, 20.9), (4.2, 23.4), (5.6, 23.4)] \
        + [(3.8, 26.5), (5.4, 26.5), (3.8, 28.6), (5.4, 28.6), (8.4, 27.6), (8.4, 28.9)]
    for x, y in spots_t: spot(x, y, TZ)
    cx('luz', 3.8, 11.7, TZ - 0.02, TZ, 13.45, 13.48)                         # sanca sobre o vidro dos fundos
    spots_s = [(x, y) for x in (4.3, 5.9) for y in (16.0, 17.6)] + [(8.2, 16.2), (8.2, 18.8), (9.2, 18.8)] \
        + [(10.9, 15.3), (10.9, 16.9), (10.9, 18.5)] + [(4.6, 21.5), (4.6, 22.8), (4.9, 26.0), (4.9, 27.3), (6.6, 26.6)] \
        + [(7.1, 21.0), (7.1, 23.0), (7.1, 25.0), (8.6, 22.5), (8.6, 24.5)]
    for x, y in spots_s: spot(x, y, TS)
    sanca(3.39, 9.81, 15.09, 18.31, TS)                                       # suíte 01
    sanca(3.39, 7.56, 25.06, 27.91, TS)                                       # suíte 03
    sanca(3.39, 6.41, 20.07, 23.31, TS)                                       # suíte 02

    # ═════════ TÉRREO ═════════
    # ── Cozinha: bancada de nogueira com tampo preto, prateleira com LED, geladeira inox ──
    cx('madeira', 3.79, 4.42, Z0, Z0 + 0.86, 14.55, 17.4)
    for y in (15.25, 15.95, 16.65): cx('preto', 4.42, 4.425, Z0 + 0.1, Z0 + 0.8, y - 0.004, y + 0.004)    # frestas das portas
    cx('granito', 3.79, 4.47, Z0 + 0.86, Z0 + 0.9, 14.55, 17.4)
    cx('preto', 3.95, 4.3, Z0 + 0.9, Z0 + 0.905, 15.7, 16.3)                    # cuba
    L.barra(M['preto'], (3.86, Z0 + 0.9, 16.0), (3.86, Z0 + 1.25, 16.0), 0.014)  # torneira preta
    L.barra(M['preto'], (3.86, Z0 + 1.25, 16.0), (4.08, Z0 + 1.25, 16.0), 0.012)
    cx('laca', 3.79, 4.05, Z0 + 1.48, Z0 + 1.51, 14.55, 17.4)                    # prateleira
    cx('luz', 3.8, 4.04, Z0 + 1.475, Z0 + 1.48, 14.6, 17.35)                     # LED sob a prateleira
    vaso(4.15, 14.9, Z0 + 0.9, 0.35, 0.16, 'folha2', alt=0.45)                # cabe sob a prateleira, longe da parede
    tigela(4.12, 17.05, Z0 + 0.9, 0.13, 'laca')
    for i, y in enumerate((14.8, 15.0, 15.2)): cil('branco', 3.92, y, Z0 + 1.51, Z0 + 1.62 + 0.03 * i, 0.05, 16)
    obj('geladeira', 4.2, 17.9, Z0, altura=1.85, rot=90, reserva=lambda: cx('metal', 3.8, 4.55, Z0, Z0 + 1.85, 17.45, 18.3))
    # churrasqueira em pedra clara: nicho iluminado embaixo, boca da grelha com tijolinho
    X2, X3, Ya, Yb = 3.79, 4.72, 13.39, 14.5
    Yi, Yf = Ya + 0.16, Yb - 0.16                                              # entre as colunas (sem faces sobrepostas)
    cx('pedra_branca', X2, X3, Z0, Z0 + 0.12, Yi, Yf)
    cx('pedra_branca', X2, X3, Z0 + 0.62, Z0 + 0.95, Yi, Yf)
    cx('pedra_branca', X2, X3, Z0 + 1.68, TZ, Yi, Yf)
    for y1, y2 in ((Ya, Yi), (Yf, Yb)): cx('pedra_branca', X2, X3, Z0, TZ, y1, y2)
    cx('pedra_branca', X2, X2 + 0.3, Z0 + 0.12, Z0 + 0.62, Yi, Yf)              # fundo do nicho
    cx('luz', X2 + 0.3, X3 - 0.05, Z0 + 0.6, Z0 + 0.62, Ya + 0.18, Yb - 0.18)     # LED do nicho
    cx('tijolo', X2, X2 + 0.42, Z0 + 0.95, Z0 + 1.68, Yi, Yf)                    # boca da churrasqueira
    cx('preto', X3 - 0.06, X3 + 0.01, Z0 + 0.93, Z0 + 0.97, Ya + 0.14, Yb - 0.14)
    cx('preto', X3 - 0.06, X3 + 0.01, Z0 + 1.66, Z0 + 1.7, Ya + 0.14, Yb - 0.14)
    for y1 in (Ya + 0.14, Yb - 0.18): cx('preto', X3 - 0.06, X3 + 0.01, Z0 + 0.93, Z0 + 1.7, y1, y1 + 0.04)
    cx('fogo', X2 + 0.42, X2 + 0.6, Z0 + 0.95, Z0 + 0.99, Ya + 0.25, Yb - 0.25)  # brasa
    for k in range(6): cx('metal', X2 + 0.45, X3 - 0.1, Z0 + 1.2, Z0 + 1.215, Ya + 0.22 + k * 0.12, Ya + 0.235 + k * 0.12)  # espetos
    # ilha em nogueira com tampo preto e cooktop
    cx('madeira', 5.62, 6.88, Z0, Z0 + 0.88, 14.4, 17.4)
    cx('granito', 5.57, 6.93, Z0 + 0.88, Z0 + 0.92, 14.35, 17.45)
    cx('preto', 5.85, 6.45, Z0 + 0.92, Z0 + 0.926, 15.55, 16.25)
    for xx, yy in ((6.0, 15.7), (6.3, 15.7), (6.0, 16.1), (6.3, 16.1)): cil('cinza', xx, yy, Z0 + 0.926, Z0 + 0.93, 0.09, 20)
    vaso(6.25, 14.75, Z0 + 0.92, 0.45, 0.2, 'folha2')
    for y in (14.85, 15.55, 16.25, 16.95):
        obj('banqueta', 7.28, y, Z0, altura=0.98, rot=-90, corta_base=0.006,
            reserva=lambda y=y: (cil('branco', 7.28, y, Z0 + 0.6, Z0 + 0.66, 0.22, 18), cil('metal', 7.28, y, Z0, Z0 + 0.6, 0.02, 8)))

    # ── Jantar: tampo de vidro fosco sobre base de nogueira, oito cadeiras brancas com palhinha ──
    cx('madeira', 9.42, 9.98, Z0, Z0 + 0.73, 15.25, 16.65)
    cx('guarda', 9.15, 10.25, Z0 + 0.73, Z0 + 0.75, 14.8, 17.1)             # vidro claro (no site o 'vidro' é o escuro das janelas)
    def cadeira(x, y, voltada):
        rot = {'o': 90, 'l': -90, 'n': 0, 's': 180}[voltada]
        obj('cadeira', x, y, Z0, altura=0.92, rot=rot, corta_base=0.006,
            reserva=lambda: cx('branco', x - 0.22, x + 0.22, Z0 + 0.4, Z0 + 0.46, y - 0.22, y + 0.22))
    for y in (15.25, 15.95, 16.65):
        cadeira(8.82, y, 'o'); cadeira(10.58, y, 'l')
    cadeira(9.7, 14.45, 'n'); cadeira(9.7, 17.45, 's')
    cil('guarda', 9.75, 15.75, Z0 + 0.75, Z0 + 0.95, 0.09, 20)               # vaso de vidro com folhagem
    obj('planta', 9.75, 15.75, Z0 + 0.8, altura=0.42, rot=40, reserva=lambda: vaso(9.75, 15.75, Z0 + 0.8, 0.2, 0.18, 'folha2'))
    tigela(9.6, 16.25, Z0 + 0.75, 0.13, 'dourado')
    livros(9.55, 16.75, Z0 + 0.75, 2, giro=1); livros(9.85, 15.15, Z0 + 0.75, 2)
    # cortinas de voal recolhidas nas pontas do vidro dos fundos e da porta lateral
    cortina(5.05, 13.55, 5.75, 13.55, Z0, TZ - 0.02); cortina(10.65, 13.55, 11.35, 13.55, Z0, TZ - 0.02)
    cortina(11.6, 14.05, 11.6, 14.35, Z0, TZ - 0.02); cortina(11.6, 16.9, 11.6, 17.25, Z0, TZ - 0.02)
    # planta no canto: espada-de-são-jorge (estreita) cabe entre a cortina, o vidro e a parede; a folhagem larga atravessava tudo
    obj('espada', 11.56, 13.62, Z0, altura=1.0, reserva=lambda: vaso(11.5, 13.7, Z0, 0.5, 0.25, 'folha', alt=0.6))

    # ── Sala de estar ──
    XE = 11.785                                                                # face interna da parede leste
    # parede da TV: painel em mármore greige até o forro, lareira linear, TV, ripado com LED dos dois lados
    cx('marmore_greige', 11.6, XE, Z0, TZ, 18.75, 20.35)
    cx('marmore_greige', 11.42, XE, Z0, Z0 + 0.2, 18.76, 20.34)                # soleira da lareira (1 cm dentro do painel)
    cx('preto', 11.57, 11.605, Z0 + 0.3, Z0 + 0.66, 18.95, 20.15)              # caixa da lareira
    cx('fogo', 11.555, 11.575, Z0 + 0.33, Z0 + 0.5, 19.05, 20.05)              # chamas
    cx('luz', 11.555, 11.575, Z0 + 0.31, Z0 + 0.33, 19.0, 20.1)
    cx('preto', 11.54, 11.6, Z0 + 1.2, Z0 + 2.02, 18.83, 20.27)                # TV
    cx('luz', 11.59, 11.6, Z0, TZ, 18.72, 18.75); cx('luz', 11.59, 11.6, Z0, TZ, 20.35, 20.38)
    cx('ripado_int', 11.74, XE, Z0, TZ, 17.95, 18.72); cx('ripado_int', 11.74, XE, Z0, TZ, 20.38, 21.3)
    cx('madeira', 11.38, 11.74, Z0 + 0.08, Z0 + 0.56, 17.98, 18.7)             # gaveteiro baixo em nogueira
    cx('preto', 11.38, 11.74, Z0, Z0 + 0.08, 18.0, 18.68)
    cx('madeira', 11.5, 11.74, Z0 + 1.75, Z0 + 1.79, 17.98, 18.7)              # prateleira suspensa
    cx('luz', 11.52, 11.74, Z0 + 1.745, Z0 + 1.75, 18.0, 18.68)
    luminaria(11.56, 18.35, Z0 + 0.56, 0.42); livros(11.56, 18.05, Z0 + 1.79, 3, giro=1)
    vaso(11.62, 18.42, Z0 + 1.79, 0.3, 0.16, 'folha', alt=0.32)               # prateleira de 24 cm: planta pequena
    # nicho em nogueira sob a escada
    for z1, z2 in ((Z0, Z0 + 0.04), (Z0 + 0.4, Z0 + 0.43), (Z0 + 0.82, Z0 + 0.86)): cx('madeira', 11.36, 11.74, z1, z2, 20.46, 21.24)
    for y1 in (20.42, 21.24): cx('madeira', 11.36, 11.74, Z0, Z0 + 0.86, y1, y1 + 0.04)
    cx('luz', 11.38, 11.73, Z0 + 0.815, Z0 + 0.82, 20.47, 21.23)
    flores(11.54, 20.75, Z0 + 0.86, 0.42); vela(11.55, 21.08, Z0 + 0.86); livros(11.55, 20.85, Z0 + 0.43, 4, giro=1)
    tigela(11.55, 21.0, Z0 + 0.04, 0.11, 'laca')
    # tapete, sofá, mesa de centro oval, duas poltronas
    tapete(8.35, 11.3, 18.15, 21.55, Z0)
    obj('sofa', 8.85, 19.75, Z0, largura=3.0, rot=90)
    obj('mesa_centro', 10.25, 19.8, Z0, largura=1.15, rot=90)
    obj('poltrona', 10.95, 17.85, Z0, altura=0.82, rot=rot_para(10.95, 17.85, 9.4, 19.9))
    obj('poltrona', 10.55, 21.75, Z0, altura=0.82, rot=rot_para(10.55, 21.75, 9.5, 19.7))
    # mesinha lateral dourada com vela
    cil('marmore_greige', 8.95, 21.55, Z0 + 0.55, Z0 + 0.58, 0.22); cil('dourado', 8.95, 21.55, Z0 + 0.25, Z0 + 0.27, 0.2)
    for a in range(3):
        L.barra(M['dourado'], (8.95 + 0.19 * math.cos(a * 2.1), Z0, 21.55 + 0.19 * math.sin(a * 2.1)),
                (8.95 + 0.19 * math.cos(a * 2.1), Z0 + 0.55, 21.55 + 0.19 * math.sin(a * 2.1)), 0.012)
    vela(8.95, 21.55, Z0 + 0.58)
    # aparador de travertino atrás do sofá, com abajur, vaso com galhos e livros
    cx('travertino', 7.76, 8.12, Z0 + 0.76, Z0 + 0.82, 18.6, 21.0)
    for y in (18.66, 20.9):
        cx('dourado', 7.8, 7.83, Z0, Z0 + 0.76, y - 0.02, y + 0.02); cx('dourado', 8.05, 8.08, Z0, Z0 + 0.76, y - 0.02, y + 0.02)
        cx('dourado', 7.8, 8.08, Z0, Z0 + 0.02, y - 0.02, y + 0.02)
    luminaria(7.94, 18.85, Z0 + 0.82, 0.48); vaso(7.97, 20.66, Z0 + 0.82, 0.55, 0.22, 'folha', alt=0.55)   # abaixo dos quadros
    livros(7.94, 19.6, Z0 + 0.82, 3); tigela(7.94, 20.05, Z0 + 0.82, 0.12)
    # três quadros em relevo iluminados na parede comprida
    if quadro and os.path.exists(os.path.join(os.path.dirname(modelos), 'texturas', 'arte1.png')):
        for nome, y in (('arte1', 18.75), ('arte2', 19.75), ('arte3', 20.75)):
            nome = nome if os.path.exists(os.path.join(os.path.dirname(modelos), 'texturas', nome + '.png')) else 'arte1'
            cx('luz', 7.745, 7.765, Z0 + 1.385, Z0 + 2.935, y - 0.015, y + 0.835)  # luz de contorno atrás da moldura
            cx('dourado', 7.765, 7.8, Z0 + 1.4, Z0 + 2.92, y, y + 0.82)
            quadro(nome, 7.8, 7.815, Z0 + 1.43, Z0 + 2.89, y + 0.03, y + 0.79)
    # hall: aparador, vasos na entrada
    obj('aparador', 7.98, 23.9, Z0, largura=1.9, rot=90)
    flores(7.98, 23.4, Z0 + 0.8, 0.45)
    for x, y in ((10.0, 26.75), (10.7, 26.75), (11.4, 26.75)): vaso(x, y, Z0, 0.8, 0.3, 'folha2')
    cortina(11.6, 21.5, 11.6, 21.85, Z0, 3.3); cortina(11.6, 22.75, 11.6, 23.1, Z0, 3.3)

    # ── Lavanderia: armários fendi, máquina, tanque e bancada escura (foto) ──
    YL = 20.07
    cx('branco', 3.4, 4.0, Z0, Z0 + 0.88, YL, YL + 0.55)                       # tanque
    cx('branco', 3.45, 3.95, Z0 + 0.88, Z0 + 0.9, YL + 0.05, YL + 0.5)
    L.barra(M['metal'], (3.7, Z0 + 0.9, YL + 0.06), (3.7, Z0 + 1.25, YL + 0.06), 0.012)
    L.barra(M['metal'], (3.7, Z0 + 1.25, YL + 0.06), (3.7, Z0 + 1.25, YL + 0.28), 0.01)
    obj('maquina_lavar', 4.36, YL + 0.3, Z0, altura=0.85, rot=0, reserva=lambda: cx('metal', 4.05, 4.68, Z0, Z0 + 0.85, YL, YL + 0.6))
    cx('taupe', 4.72, 6.4, Z0 + 0.1, Z0 + 0.86, YL, YL + 0.58)
    for x in (5.28, 5.84): cx('preto', x - 0.004, x + 0.004, Z0 + 0.12, Z0 + 0.84, YL + 0.58, YL + 0.585)
    cx('preto', 4.72, 6.4, Z0, Z0 + 0.1, YL, YL + 0.54)
    cx('granito', 4.05, 6.42, Z0 + 0.86, Z0 + 0.9, YL, YL + 0.62)
    cx('taupe', 3.4, 6.4, Z0 + 1.62, TZ, YL, YL + 0.36)                        # aéreo até o forro
    for x in (4.0, 4.6, 5.2, 5.8): cx('preto', x - 0.004, x + 0.004, Z0 + 1.62, TZ, YL + 0.36, YL + 0.365)
    cx('luz', 3.42, 6.38, Z0 + 1.6, Z0 + 1.62, YL + 0.25, YL + 0.34)          # LED sob o aéreo
    vaso(6.15, YL + 0.3, Z0 + 0.9, 0.35, 0.18, 'folha', alt=0.5)               # cabe sob o aéreo
    cx('palha', 5.35, 5.75, Z0 + 0.9, Z0 + 1.0, YL + 0.1, YL + 0.42)          # cesto com toalhas
    for k in range(3): L.barra(M['cama'], (5.4, Z0 + 1.03, YL + 0.16 + k * 0.1), (5.7, Z0 + 1.03, YL + 0.16 + k * 0.1), 0.045)

    # ── Dormitório do térreo ──
    cabeceira(3.385, 22.0, 24.9, Z0, 1, 2.3)
    cama(4.55, 23.45, Z0, 2.1)
    tapete(3.6, 6.1, 22.2, 24.8, Z0)
    cx('carvalho', 5.85, 6.41, Z0, Z0 + 2.4, 21.9, 23.1)
    cortina(3.47, 22.1, 3.47, 22.45, Z0, 3.3); cortina(3.47, 23.85, 3.47, 24.2, Z0, 3.3)
    # banheiros sociais
    def banheiro(tx, ty, trot, px, py, prot, z0, toalha=None):
        obj('vaso_sanitario', tx, ty, z0, altura=0.75, rot=trot, reserva=lambda: cx('branco', tx - 0.2, tx + 0.2, z0, z0 + 0.4, ty - 0.3, ty + 0.3))
        obj('pia', px, py, z0 + 0.35, largura=0.9, rot=prot, reserva=lambda: cx('branco', px - 0.25, px + 0.25, z0 + 0.8, z0 + 0.88, py - 0.25, py + 0.25))
    banheiro(5.7, 18.85, 0, 4.2, 18.75, 0, Z0)           # social 01
    banheiro(2.95, 13.85, 0, 2.95, 15.75, 180, Z0)       # social 02

    # ── Abrigo e varanda ──
    obj('carro', 4.3, 27.7, 0.12, comprimento=4.48, rot=0)              # Tucson (Sketchfab, razor24, CC-BY): de frente para dentro, como na foto
    obj('ombrelone', 12.3, 9.6, 0.05, altura=2.7)
    for x in (9.0, 10.4): obj('poltrona_vime', x, 12.15, 0.05, altura=0.85, rot=180)
    cil('tapete', 9.7, 12.0, 0.05, 0.065, 1.0, 40); cil('palha', 9.7, 12.0, 0.05, 0.45, 0.26, 20)
    vela(9.7, 12.0, 0.45)
    cil('tapete', 6.2, 12.1, 0.05, 0.065, 0.9, 40)
    obj('vaso_jardim', 3.6, 12.1, 0.05, altura=1.5, reserva=lambda: vaso(3.6, 12.0, 0.0, 1.4, 0.55, 'folha'))
    obj('vaso_jardim', 11.5, 12.6, 0.05, altura=1.3, rot=90)
    if tem('espreguicadeira'):
        for y in (4.9, 6.2): objeto('espreguicadeira', 3.2, y, 0.05, altura=0.8, rot=90)
        cx('cama', 2.75, 3.55, 0.47, 0.49, 4.65, 5.1)                         # toalha dobrada
    # spots no beiral da varanda (laje de cima)
    for x in (4.2, 5.9, 7.6, 9.3, 11.0): spot(x, 12.2, LAJE_B)

    # ═════════ SUPERIOR ═════════
    # ── Suíte 01: cabeceira estofada, painel com TV que separa o closet, armários de vidro iluminados ──
    cabeceira(3.385, 15.12, 18.3, S0, 1, 2.5)
    cama(4.6, 16.72, S0, 2.3)
    tapete(3.9, 6.3, 15.35, 18.05, S0 + 0.02)                                 # sobre o porcelanato (antes ficava 2 mm abaixo dele)
    obj('espada', 6.35, 15.45, S0, altura=1.05)
    cortina(7.95, 15.2, 8.6, 15.2, S0, TS - 0.02)
    # painel divisor (vidro e bronze, prateleiras com LED, TV voltada para a cama)
    DX1, DX2, DY1, DY2 = 6.75, 7.12, 16.35, 18.3
    for y1 in (DY1, (DY1 + DY2) / 2 - 0.015, DY2 - 0.03): cx('dourado', DX1, DX2, S0, S0 + 2.45, y1, y1 + 0.03)
    for x1 in (DX1, DX2 - 0.03):
        for z in (0.0, 2.42): cx('dourado', x1, x1 + 0.03, S0 + z, S0 + z + 0.03, DY1, DY2)
    cx('carvalho', 6.91, 6.96, S0 + 0.7, S0 + 1.8, DY1 + 0.03, DY2 - 0.03)     # fundo da TV termina sob a prateleira
    for z in (0.02, 0.45, 0.7, 1.8, 2.15, 2.42):
        cx('carvalho', DX1 + 0.03, DX2 - 0.03, S0 + z, S0 + z + 0.025, DY1 + 0.03, DY2 - 0.03)
        if z > 0.1: cx('luz', DX1 + 0.03, DX2 - 0.03, S0 + z - 0.006, S0 + z, DY1 + 0.04, DY2 - 0.04)
    cx('preto', 6.7, 6.75, S0 + 0.95, S0 + 1.62, 16.75, 17.95)                # TV
    # vão de 32 cm entre as prateleiras e 31 cm de fundo: plantas pequenas no centro de cada nicho (eram de 75 cm,
    # atravessavam as prateleiras, e a segunda estava duplicada dentro do laço)
    PX = (DX1 + DX2) / 2
    vaso(PX, 16.75, S0 + 1.825, 0.25, 0.13, 'folha', alt=0.27); vaso(PX, 17.55, S0 + 1.825, 0.25, 0.13, 'folha2', alt=0.24)
    livros(PX, 17.95, S0 + 1.825, 2, giro=1)
    for y in (16.65, 17.95): cx('laca', 6.78, 6.9, S0 + 0.475, S0 + 0.68, y - 0.14, y + 0.14)
    vela(6.84, 17.3, S0 + 0.475)
    for y in (16.65, 17.95): cx('laca', 6.97, 7.08, S0 + 2.175, S0 + 2.36, y - 0.15, y + 0.15)
    # closet: armários de vidro iluminados por dentro e armários de carvalho com puxador preto
    XA = 9.815
    def armario_vidro(y1, y2, x_fundo, prof=0.58, sentido=-1):
        xf = x_fundo + sentido * prof
        lo, hi = sorted((x_fundo, xf))
        cx('luz_suave', min(x_fundo, x_fundo + sentido * 0.02), max(x_fundo, x_fundo + sentido * 0.02), S0 + 0.1, S0 + 2.45, y1, y2)
        for z in (0.0, 0.62, 1.95, 2.2, 2.45):
            cx('carvalho', lo, hi, S0 + z, S0 + z + 0.025, y1, y2)
        for k in range(int((y2 - y1) / 0.5) + 1):
            yy = y1 + (y2 - y1) * k / max(1, int((y2 - y1) / 0.5))
            cx('dourado', xf - 0.015, xf + 0.015, S0, S0 + 2.47, yy - 0.012, yy + 0.012)
        L.barra(M['metal'], ((lo + hi) / 2, S0 + 1.9, y1 + 0.03), ((lo + hi) / 2, S0 + 1.9, y2 - 0.03), 0.01)
        roupas = ('cama', 'branco', 'tapete', 'cama', 'laca', 'cinza')
        n = int((y2 - y1) / 0.075)
        for k in range(1, n):
            yy = y1 + k * (y2 - y1) / n
            cx(roupas[k % len(roupas)], (lo + hi) / 2 - 0.22, (lo + hi) / 2 + 0.22, S0 + 1.9 - 0.75 - 0.15 * (k % 3), S0 + 1.88, yy - 0.012, yy + 0.012)
        for k in range(2):                                                    # caixas organizadoras em cima
            yy = y1 + (y2 - y1) * (k + 1) / 3
            cx('laca', lo + 0.1, hi - 0.1, S0 + 2.225, S0 + 2.4, yy - 0.15, yy + 0.15)
        cx('carvalho', lo, hi, S0 + 0.025, S0 + 0.6, y1 + 0.02, y2 - 0.02)       # gavetas
        for z in (0.2, 0.4): cx('laca', xf, xf + 0.006 * sentido, S0 + z, S0 + z + 0.012, y1 + 0.05, y2 - 0.05)   # puxador para fora da gaveta
    def armario_madeira(x1, x2, y1, y2, portas_em_x=True, n=4):
        cx('carvalho', x1, x2, S0, S0 + 2.45, y1, y2)
        for k in range(1, n):
            if portas_em_x:
                yy = y1 + (y2 - y1) * k / n; xf = x1 - 0.002
                cx('preto', xf - 0.004, xf, S0 + 0.05, S0 + 2.4, yy - 0.003, yy + 0.003)
                cx('preto', xf - 0.03, xf, S0 + 0.9, S0 + 1.5, yy - 0.03 if k % 2 else yy + 0.01, yy - 0.01 if k % 2 else yy + 0.03)
            else:
                xx = x1 + (x2 - x1) * k / n; yf = y1 - 0.002
                cx('preto', xx - 0.003, xx + 0.003, S0 + 0.05, S0 + 2.4, yf - 0.004, yf)
                cx('preto', xx - 0.03 if k % 2 else xx + 0.01, xx - 0.01 if k % 2 else xx + 0.03, S0 + 0.9, S0 + 1.5, yf - 0.03, yf)
    armario_vidro(15.15, 16.75, XA)
    armario_madeira(XA - 0.6, XA, 16.78, 18.3)
    armario_madeira(7.72, XA, 19.32, 19.915, portas_em_x=False, n=4)
    armario_vidro(18.42, 19.3, 6.585, sentido=1)

    # ── Banheiro da suíte 01: mármore calacatta, banheira com saia de travertino, bancada iluminada, louças pretas ──
    BX1, BX2, BY1, BY2 = 9.985, 11.785, 13.985, 20.115
    E = 0.012
    cx('calacatta', BX1, BX1 + E, S0, TS, BY1, 16.3); cx('calacatta', BX1, BX1 + E, S0, TS, 17.2, BY2)
    cx('calacatta', BX1, BX1 + E, S0 + 2.1, TS, 16.3, 17.2)
    cx('calacatta', BX2 - E, BX2, S0, TS, BY1, BY2)
    cx('calacatta', BX1, 10.2, S0, TS, BY1, BY1 + E); cx('calacatta', 10.2, BX2, S0, S0 + 0.6, BY1, BY1 + E)
    cx('calacatta', 10.2, BX2, S0 + 2.3, TS, BY1, BY1 + E)
    cx('calacatta', BX1, BX2, S0, TS, BY2 - E, BY2)
    cx('luz', BX1 + E, BX1 + 0.05, TS - 0.025, TS, BY1, BY2)                   # LED no alto da parede de mármore
    # banheira embutida
    cx('travertino', BX1 + E, BX2 - E, S0, S0 + 0.5, BY1 + E, 14.95)
    cx('travertino', BX1 + E, BX2 - E, S0 + 0.5, S0 + 0.55, BY1 + E, 15.0)
    cx('luz', BX1 + 0.05, BX2 - 0.05, S0 + 0.47, S0 + 0.49, 14.95, 14.962)
    cx('luz', BX1 + 0.05, BX2 - 0.05, S0, S0 + 0.02, 14.95, 14.97)
    cx('branco', 10.45, 11.35, S0 + 0.55, S0 + 0.57, 14.15, 14.8)
    # pontas redondas 2 mm abaixo do retângulo: os topos no mesmo plano piscavam
    cil('branco', 10.45, 14.475, S0 + 0.55, S0 + 0.568, 0.325, 32); cil('branco', 11.35, 14.475, S0 + 0.55, S0 + 0.568, 0.325, 32)
    cx('preto', 10.05, 10.2, S0 + 0.57, S0 + 0.62, 14.35, 14.6)               # apoio de cabeça
    orquidea(10.2, 14.18, S0 + 0.55, 0.4); orquidea(11.6, 14.18, S0 + 0.55, 0.4)   # menores, sem entrar no mármore
    # bancada flutuante com duas cubas pretas, LED embaixo e painéis com contorno iluminado
    cx('travertino', 11.25, BX2 - E, S0 + 0.5, S0 + 0.85, 15.2, 17.95)
    cx('travertino', 11.2, BX2 - E, S0 + 0.85, S0 + 0.9, 15.2, 17.95)
    cx('luz', 11.28, BX2 - E, S0 + 0.48, S0 + 0.5, 15.25, 17.9)
    for y in (15.85, 17.25):
        cx('preto', 11.33, 11.65, S0 + 0.9, S0 + 0.91, y - 0.22, y + 0.22)
        L.barra(M['preto'], (11.72, S0 + 0.9, y), (11.72, S0 + 1.18, y), 0.012)
        L.barra(M['preto'], (11.72, S0 + 1.18, y), (11.55, S0 + 1.18, y), 0.01)
        cx('luz', BX2 - E - 0.012, BX2 - E, S0 + 1.2, S0 + 2.45, y - 0.52, y - 0.5); cx('luz', BX2 - E - 0.012, BX2 - E, S0 + 1.2, S0 + 2.45, y + 0.5, y + 0.52)
        cx('luz', BX2 - E - 0.012, BX2 - E, S0 + 1.2, S0 + 1.22, y - 0.52, y + 0.52); cx('luz', BX2 - E - 0.012, BX2 - E, S0 + 2.43, S0 + 2.45, y - 0.52, y + 0.52)
        cx('marmore_greige', BX2 - E - 0.008, BX2 - E, S0 + 1.24, S0 + 2.41, y - 0.48, y + 0.48)
    cx('dourado', 11.3, 11.6, S0 + 0.9, S0 + 0.915, 16.35, 16.75)              # bandeja com velas e difusor
    vela(11.4, 16.45, S0 + 0.915); vela(11.5, 16.62, S0 + 0.915)
    orquidea(11.5, 17.75, S0 + 0.9)
    # vaso preto e box com vidro e chuveiro preto
    obj('vaso_sanitario', 10.3, 17.75, S0, altura=0.75, rot=90)
    cx('guarda', BX1 + E, 11.05, S0, S0 + 2.0, 18.84, 18.86)
    cx('caixilho', BX1 + E, 11.05, S0 + 2.0, S0 + 2.04, 18.83, 18.87); cx('caixilho', 11.03, 11.07, S0, S0 + 2.04, 18.83, 18.87)
    cx('preto', 10.05, 10.55, S0 + 2.2, S0 + 2.22, 19.25, 19.65)
    cx('preto', BX1 + E, 10.3, S0 + 2.22, S0 + 2.27, 19.42, 19.48)
    cx('preto', BX1 + E, BX1 + 0.03, S0 + 1.0, S0 + 1.16, 19.38, 19.52)
    L.barra(M['preto'], (BX1 + 0.03, S0 + 1.16, 19.45), (BX1 + 0.03, S0 + 2.22, 19.45), 0.012)
    cx('preto', BX1 + E, BX1 + 0.05, S0 + 1.05, S0 + 1.3, 19.85, 19.9)
    cx('calacatta', BX1 + E, 11.05, S0, S0 + 0.03, 18.87, BY2 - E)             # piso do box 1 cm acima do porcelanato

    # ── Suíte 02 (planta: cabeceira na parede do banheiro da suíte 03, janela na lateral; foto: janela com voil, espada) ──
    cabeceira(23.315, 3.385, 5.75, S0, -1, 2.5, parede='y')
    cama(4.57, 22.15, S0, 2.15, giro=180)                                     # sem tapete, como na foto (o antigo ficava sob o piso)
    cortina(3.47, 20.15, 3.47, 20.7, S0, TS - 0.05, trilho=False); cortina(3.47, 22.6, 3.47, 23.2, S0, TS - 0.05, trilho=False)
    cx('preto', 3.45, 3.49, TS - 0.05, TS - 0.02, 20.15, 23.2)                    # trilho único
    obj('espada', 3.75, 20.4, S0, altura=1.05)
    banheiro(5.6, 23.9, 0, 4.1, 23.85, 0, S0)       # banheiro da suíte 03
    banheiro(5.6, 18.85, 0, 4.1, 18.8, 0, S0)       # banheiro da suíte 02

    # ── Suíte 03 (foto do quarto): cabeceira estofada, TV com painel e LED, aparador baixo, cortinas ──
    cabeceira(3.385, 25.06, 27.91, S0, 1, 2.5)
    cama(4.6, 26.5, S0, 2.2)                                                  # sem tapete, como na foto
    cx('carvalho', 7.52, 7.565, S0 + 0.95, S0 + 2.25, 25.55, 27.4)            # painel da TV
    cx('luz', 7.5, 7.565, S0 + 0.93, S0 + 0.95, 25.6, 27.35)
    if quadro and os.path.exists(os.path.join(os.path.dirname(modelos), 'texturas', 'tv_tela.png')):
        cx('preto', 7.49, 7.52, S0 + 1.12, S0 + 1.9, 25.85, 27.1)
        quadro('tv_tela', 7.485, 7.49, S0 + 1.15, S0 + 1.87, 25.88, 27.07, luz=1.2)
    else: cx('preto', 7.49, 7.52, S0 + 1.12, S0 + 1.9, 25.85, 27.1)
    cx('laca', 7.12, 7.565, S0 + 0.1, S0 + 0.55, 25.35, 27.65)                # aparador baixo
    cx('luz', 7.14, 7.55, S0 + 0.08, S0 + 0.1, 25.4, 27.6)
    vaso(7.3, 26.95, S0 + 0.55, 0.3, 0.18, 'folha', alt=0.42); livros(7.32, 25.75, S0 + 0.55, 3, giro=1)   # abaixo da TV
    cil('preto', 7.32, 26.3, S0 + 0.55, S0 + 0.72, 0.04, 12)                  # difusor
    for k in range(4): L.barra(M['preto'], (7.32, S0 + 0.72, 26.3), (7.32 + 0.05 * math.cos(k * 1.6), S0 + 0.95, 26.3 + 0.05 * math.sin(k * 1.6)), 0.003, 4)
    cortina(3.6, 27.82, 4.3, 27.82, S0, TS - 0.02); cortina(6.85, 27.82, 7.5, 27.82, S0, TS - 0.02)
    cx('preto', 4.25, 6.87, S0 + 2.3, S0 + 2.5, 27.92, 28.08)                 # caixa da persiana
    obj('espada', 6.85, 27.55, S0, altura=1.05)                                # fora do aparador

    # ── Mezanino: ripado iluminado na parede do fundo do vazio (foto da escada), plantas ──
    cx('ripado', 7.7, 9.85, S0, TS, 20.085, 20.13)
    cx('luz', 7.7, 9.85, TS - 0.02, TS, 20.13, 20.16)
    for x in (8.15, 8.68, 9.2): vaso(x, 26.75, S0, 0.7, 0.28, 'folha2', alt=0.95)   # longe do ripado e da borda do vazio

    # ── Sacada 01 ──
    for x in (9.0, 10.4): obj('poltrona_vime', x, 12.2, S0, altura=0.85, rot=180)
    cil('tapete', 9.7, 12.1, S0, S0 + 0.015, 0.95, 40); cil('palha', 9.7, 12.1, S0, S0 + 0.42, 0.25, 20)
    vela(9.7, 12.1, S0 + 0.42)
    obj('vaso_jardim', 3.8, 12.0, S0, altura=1.3, reserva=lambda: vaso(3.8, 12.2, S0, 1.1, 0.45, 'folha'))
    obj('vaso_jardim', 11.55, 11.55, S0, altura=1.1, rot=45)
    # sacada 02 (frente)
    obj('poltrona_vime', 5.2, 29.3, S0, altura=0.85, rot=0); obj('poltrona_vime', 6.3, 29.3, S0, altura=0.85, rot=0)
    obj('vaso_jardim', 3.95, 29.45, S0, altura=1.2); obj('vaso_jardim', 7.18, 28.65, S0, altura=1.1, rot=120)   # longe da fachada
    # vasos sanitários em louça preta (o modelo saiu cinza): material próprio por peça, para o bake
    for o in [o for o in bpy.data.objects if o.name.startswith('vaso_sanitario') and o.type == 'MESH']:
        m = M['louca'].copy(); m.name = 'louca_' + o.name
        o.data.materials.clear(); o.data.materials.append(m)
