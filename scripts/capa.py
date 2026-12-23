"""Gera img/capa/capa.webp (tela larga) e capa-m.webp (celular): o primeiro quadro do 3D, para abrir sem espera.
Rode com o site servido em http://localhost:5182 (python -m http.server 5182):
    C:/Python311/python.exe scripts/capa.py
"""
import base64, io, os
from PIL import Image
from playwright.sync_api import sync_playwright

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
TELAS = [('capa', dict(viewport={'width': 1600, 'height': 900}, device_scale_factor=1.2)),
         ('capa-m', dict(viewport={'width': 412, 'height': 892}, device_scale_factor=2, is_mobile=True, has_touch=True))]

with sync_playwright() as p:
    nav = p.chromium.launch(executable_path=CHROME, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    for nome, opc in TELAS:
        pg = nav.new_page(**opc)
        pg.add_init_script("""HTMLCanvasElement.prototype.getContext = (o => function (t, a) {
            return o.call(this, t, t.startsWith('webgl') ? { ...a, preserveDrawingBuffer: true } : a); })(HTMLCanvasElement.prototype.getContext);""")
        pg.goto('http://localhost:5182/', wait_until='load')
        pg.wait_for_function("document.querySelector('#carregando').classList.contains('fim')", timeout=180000)
        url = pg.evaluate("""() => { const T = document.querySelector('#tour').contentWindow.TOUR;
            T.gl.setAnimationLoop(null); T.ORB.az = 0.42; T.ORB.mao = 1e12; T.passoCam(0); T.corta(); T.desenhar(0); T.corta(); T.desenhar(0);
            return T.gl.domElement.toDataURL('image/png'); }""")
        im = Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGB')
        im.save(os.path.join(RAIZ, 'img', 'capa', nome + '.webp'), quality=82, method=6)
        print(nome, im.size, os.path.getsize(os.path.join(RAIZ, 'img', 'capa', nome + '.webp')) // 1024, 'KB', flush=True)
        pg.close()
    nav.close()
