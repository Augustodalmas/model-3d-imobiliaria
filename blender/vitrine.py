"""Vitrine: alinha todos os objetos gerados (blender/modelos/*.glb) para conferir escala e orientação.
    blender -b -P blender/vitrine.py -- [--alvo 1.0]   ->  blender/render/vitrine.png
Cada objeto é escalado para a altura de ALTURAS (m); a frente deve estar voltada para a câmera (-Y).
"""
import bpy, os, sys, glob, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *
ALTURAS = dict(sofa=0.9, poltrona=0.85, mesa_centro=0.45, cadeira=0.95, banqueta=0.8, cama=1.3, poltrona_vime=0.9, carro=1.65,
               espreguicadeira=0.9, planta=1.6, guarda_roupa=2.4, ilha=0.95, lareira=1.3, palmeira=5.0, arbusto=1.0)
cena = limpar_cena()
nomes = sorted(os.path.basename(f)[:-4] for f in glob.glob(os.path.join(MODELOS, '*.glb')))
chao = bpy.data.objects.new('c', bpy.data.meshes.new('c')); 
x = 0
for n in nomes:
    ob = importar_objeto(n, x, 0, 0, altura=ALTURAS.get(n, 1.0), y_blender=True)
    if ob: x += max(ob.dimensions.x, 1.0) + 0.6
    print(n, [round(d, 2) for d in ob.dimensions] if ob else None)
cena.world = bpy.data.worlds.new('w'); cena.world.use_nodes = True
cena.world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.8, 0.82, 0.85, 1); cena.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.2
sol(cena, (-0.4, -0.7, 0.7), forca=2.5)
captador_de_sombra(cena, 0, 200).is_shadow_catcher = False
bpy.data.objects['Chao'].data.materials.append(liso('cinza_chao', (0.7, 0.7, 0.7), rug=1))
camera(cena, (x / 2, 0, 1.0), 8, x * 0.9 + 4, 35)
configurar_render(cena, 48, 2400, 700); cena.render.film_transparent = False
cena.render.filepath = os.path.join(RENDER, 'vitrine.png')
bpy.ops.render.render(write_still=True)
