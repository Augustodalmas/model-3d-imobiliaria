"""Extrai as paredes das pranchas (PDF vetorial) em retângulos de metros.
Uso: C:/Python311/python.exe -I scripts/paredes.py  ->  dados/paredes.json
Parede = cinza 192 na prancha renderizada em tons de cinza. Referência: canto sup. esq. do terreno.
"""
import json, os, sys
import pymupdf as fitz, numpy as np
from scipy import ndimage as ndi

AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.dirname(AQUI)
DPI = 190; S = 37.7  # pt por metro (1:75 em A1)
PAV = {  # clip em pt (x0,y0,x1,y1) e origem do terreno em pt
    'terreo':   ((300, 520, 740, 1270), (243, 99)),
    'superior': ((1080, 590, 1560, 1290), (1028, 112)),
}

def runs(m):
    """Cobre a máscara com retângulos: faixas horizontais iguais empilhadas."""
    out, abertos = [], {}
    for y in range(m.shape[0] + 1):
        linha = m[y] if y < m.shape[0] else np.zeros(m.shape[1], bool)
        d = np.diff(np.concatenate(([0], linha.astype(np.int8), [0])))
        ini, fim = np.where(d == 1)[0], np.where(d == -1)[0]
        atuais = {}
        for a, b in zip(ini, fim):
            ach = next((k for k in abertos if abs(k[0] - a) <= 2 and abs(k[1] - b) <= 2), None)
            if ach: atuais[ach] = abertos.pop(ach)
            else: atuais[(a, b)] = y
        for k, y0 in abertos.items(): out.append((k[0], y0, k[1], y))
        abertos = atuais
    return out

doc = fitz.open(os.path.join(RAIZ, 'Prancha 01.pdf')); pg = doc[0]
res = {}
for nome, (clip, (ox, oy)) in PAV.items():
    pm = pg.get_pixmap(dpi=DPI, clip=fitz.Rect(*clip), colorspace=fitz.csGRAY)
    a = np.frombuffer(pm.samples, dtype=np.uint8).reshape(pm.h, pm.w)
    m = ndi.binary_opening((a >= 190) & (a <= 194), iterations=2)
    lab, n = ndi.label(m); sz = ndi.sum(m, lab, range(1, n + 1))
    m = np.isin(lab, [i + 1 for i, s in enumerate(sz) if s > 400])
    k = 72 / DPI
    rects = []
    for x0, y0, x1, y1 in runs(m):
        if (x1 - x0) * (y1 - y0) < 60: continue
        X0 = (clip[0] + x0 * k - ox) / S; X1 = (clip[0] + x1 * k - ox) / S
        Y0 = (clip[1] + y0 * k - oy) / S; Y1 = (clip[1] + y1 * k - oy) / S
        rects.append([round(X0, 2), round(Y0, 2), round(X1, 2), round(Y1, 2)])
    res[nome] = rects
    xs = [r[0] for r in rects] + [r[2] for r in rects]; ys = [r[1] for r in rects] + [r[3] for r in rects]
    print(nome, len(rects), 'x', min(xs), max(xs), 'y', min(ys), max(ys))
os.makedirs(os.path.join(RAIZ, 'dados'), exist_ok=True)
json.dump(res, open(os.path.join(RAIZ, 'dados', 'paredes.json'), 'w'))
