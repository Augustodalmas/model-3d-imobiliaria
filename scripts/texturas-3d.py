"""Prepara as texturas de luz gravadas pelo blender/assar.py (blender/assado/*.png) para a página.

O espaço entre as ilhas do mapa UV é preto. De longe a GPU usa versões reduzidas da textura (mipmaps), que
misturam esse preto com a borda das peças e escurecem as quinas. Antes de salvar, o vazio é preenchido com a cor
das ilhas vizinhas (push-pull: média em níveis cada vez menores, depois volta preenchendo só onde estava vazio).

Saída: blender/preenchido/<nome>.png na resolução do bake, sem perda; depois `node scripts/otimizar-3d.mjs texturas`
gera img/3d/tex/ (KTX2 ou WebP). O céu sai direto em img/3d/ceu.webp.
Uso: C:/Python311/python.exe scripts/texturas-3d.py [qualidade do céu]
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
ORIGEM, DESTINO, CEU = RAIZ / 'blender' / 'assado', RAIZ / 'blender' / 'preenchido', RAIZ / 'img' / '3d'
DESTINO.mkdir(exist_ok=True)
QUALIDADE = int(sys.argv[1]) if len(sys.argv) > 1 else 100
SEM_PREENCHER = {'ceu'}                   # já cobre a imagem toda


def preencher(cor, peso):
    """cor: HxWx3 já multiplicada pelo peso; peso: HxW (1 = pixel da ilha, 0 = vazio)."""
    h, w = peso.shape
    if h <= 1 or w <= 1 or h % 2 or w % 2:
        media = cor.reshape(-1, 3).sum(0) / max(peso.sum(), 1e-6)
        return np.where(peso[..., None] > 0, cor / np.maximum(peso, 1e-6)[..., None], media)
    c2 = cor.reshape(h // 2, 2, w // 2, 2, 3).sum((1, 3))
    p2 = peso.reshape(h // 2, 2, w // 2, 2).sum((1, 3))
    baixo = np.repeat(np.repeat(preencher(c2, p2), 2, 0), 2, 1)
    return np.where(peso[..., None] > 0, cor / np.maximum(peso, 1e-6)[..., None], baixo)


for png in sorted(ORIGEM.glob('*.png')):
    im = Image.open(png).convert('RGB')
    if png.stem not in SEM_PREENCHER:
        a = np.asarray(im, dtype=np.float32)
        peso = (a.max(axis=2) > 0).astype(np.float32)
        im = Image.fromarray(np.clip(preencher(a * peso[..., None], peso), 0, 255).astype(np.uint8))
    if png.stem == 'ceu': im.save(CEU / 'ceu.webp', 'WEBP', quality=QUALIDADE, method=6)
    else: im.save(DESTINO / png.name, compress_level=1)
    print(f'{png.stem}: {im.width}px', flush=True)
