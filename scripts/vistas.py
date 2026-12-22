"""Mede que partes da casa (img/3d/partes.json) cada parada do tour mostra e grava img/3d/vistas.json.

Para cada parada, desenha a vista em tela larga, de celular em pé e ultralarga, olhando ao redor até onde o arrastar
deixa. Depois esconde uma parte por vez: se algum pixel muda, a parada precisa dela. "partes" = o enquadramento
parado; "amplas" = olhando ao redor; "agua" = a piscina aparece no enquadramento parado (lá fora, a água anda).
Rode de novo quando mudar câmera de parada ou a divisão das partes (scripts/otimizar-3d.mjs).
Com o site servido em http://localhost:5182:
    C:/Python311/python.exe scripts/vistas.py
"""
import json, os
from playwright.sync_api import sync_playwright

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'

MEDIR = """async () => {
  const { PARADAS, renderer, THREE, scene, partes } = window.__casa;
  const GRAU = Math.PI / 180, lente = mm => 2 * Math.atan(18 / mm);
  const telas = [[320, 180], [180, 390], [420, 180]].map(([w, h]) => ({ w, h, rt: new THREE.WebGLRenderTarget(w, h), px: new Uint8Array(w * h * 4) }));
  const cam = new THREE.PerspectiveCamera(); cam.layers.enable(1); cam.near = 0.05; cam.far = 700;
  const dir = new THREE.Vector3(), eixo = new THREE.Vector3(0, 1, 0);
  let agua = null; scene.traverse(o => { if (o.name === 'casa_agua') agua = o; });
  function desenhar(s, t, yaw, pitch) {                          // como aplicarCamera() do casa.js
    let v = 2 * Math.atan(Math.tan(lente(s.lente) / 2) / (16 / 9)); if (t.w < t.h) v *= 1.22;
    cam.fov = v / GRAU; cam.aspect = t.w / t.h; cam.updateProjectionMatrix();
    cam.position.copy(s.cam); dir.copy(s.alvo).sub(s.cam);
    const len = dir.length(); dir.applyAxisAngle(eixo, yaw); dir.y += Math.tan(pitch) * Math.hypot(dir.x, dir.z); dir.setLength(len);
    cam.lookAt(dir.add(s.cam));
    renderer.setRenderTarget(t.rt); renderer.render(scene, cam); renderer.setRenderTarget(null);
    const px = new Uint8Array(t.w * t.h * 4); renderer.readRenderTargetPixels(t.rt, 0, 0, t.w, t.h, px); return px;
  }
  const difere = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 6 && ++n >= 3) return true; return false; };
  const nomes = Object.keys(partes).filter(p => p !== 'estrutura');
  const olhares = []; for (const y of [-1.1, -0.55, 0, 0.55, 1.1]) for (const p of [-0.45, 0, 0.45]) olhares.push([y, p]);
  return PARADAS.map(s => {
    const vistas = new Set(), amplas = new Set(); let comAgua = false;
    for (const t of telas) for (const [y, p] of olhares) {
      const base = desenhar(s, t, y, p), parado = y === 0 && p === 0;
      for (const n of nomes) {
        if (parado ? vistas.has(n) : amplas.has(n)) continue;
        partes[n].visible = false; const sem = desenhar(s, t, y, p); partes[n].visible = true;
        if (difere(base, sem)) { amplas.add(n); if (parado) vistas.add(n); }
      }
      if (parado && agua && !comAgua) { agua.visible = false; comAgua = difere(base, desenhar(s, t, y, p)); agua.visible = true; }
    }
    return { titulo: s.titulo, partes: nomes.filter(n => vistas.has(n)), amplas: nomes.filter(n => amplas.has(n)), agua: comAgua };
  });
}"""

with sync_playwright() as p:
    nav = p.chromium.launch(executable_path=CHROME, args=['--use-angle=d3d11', '--ignore-gpu-blocklist'])
    pg = nav.new_page(viewport={'width': 1280, 'height': 720})
    pg.goto('http://localhost:5182/', wait_until='load')
    n = len(json.load(open(os.path.join(RAIZ, 'img', '3d', 'partes.json'))))
    pg.wait_for_function(f"window.__casa && Object.keys(window.__casa.partes).length === {n}", timeout=300000)   # na órbita tudo carrega
    pg.wait_for_timeout(1500)
    vistas = pg.evaluate(MEDIR)
    nav.close()
for i, v in enumerate(vistas):
    print(f"{i:2d} {v['titulo'][:22]:22s} parado: {', '.join(v['partes']) or '-':40s} ao redor: {', '.join(v['amplas']) or '-'}{'  (água)' if v['agua'] else ''}")
json.dump([{k: v[k] for k in ('partes', 'amplas', 'agua')} for v in vistas], open(os.path.join(RAIZ, 'img', '3d', 'vistas.json'), 'w'))
