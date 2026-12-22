/*
 * Sobrado Ipê: maquete 3D com a luz gravada no Blender (blender/assar_casa.py).
 *  - abertura: a casa gira sozinha; arrastar gira à mão;
 *  - percurso: a rolagem leva a câmera da rua até as suítes, parada por parada (cada uma com foto e metragem do projeto);
 *    arrastar dentro de uma parada olha ao redor;
 *  - a cena é uma só, fixa atrás da página; o conteúdo abaixo do percurso a cobre.
 * Coordenadas do Blender/terreno (x, y, altura) viram (x, altura, y) no three.js.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const $ = s => document.querySelector(s);
const canvas = $('#cena'), fade = $('#fade'), topo = $('#topo'), capa = $('#capa'), fotoParada = $('#foto-parada');
const percurso = $('#percurso'), corpo = document.querySelector('.corpo');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const CAPA = location.search === '?capa';                       // scripts/capa.py: a órbita fica parada para tirar a capa
const BUSCA = new URLSearchParams(location.search);
const DEBUG = BUSCA.has('debug') && (BUSCA.get('debug') || 'sim');   // ?debug: painel com renderer.info; ?debug=continuo: redesenha sempre (mede FPS)
// perfil leve (celular, ?celular ou placa de vídeo integrada, veja LEVE): malha simplificada, sem reflexo no piso e
// resolução até 1,5×. As texturas são as mesmas. O computador com placa dedicada fica no máximo.
const CELULAR = BUSCA.has('celular') || (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900);
const ZAP = '5554984096156';
const ZAP_TEXTO = 'Olá! Vi o site do sobrado de 276 m² com 3 suítes e quero saber valores e condições.';

// ---------- Paradas do percurso (áreas do projeto aprovado) ----------
const P = (x, y, h) => new THREE.Vector3(x, h, y);
const PARADAS = [
  { titulo: 'A chegada', area: '', fotos: ['fachada'], ext: true,
    texto: 'Fachada em pedra, ripado de madeira e vidro, com laje plana e luz embutida no beiral. O jardim da frente leva ao hall de entrada.',
    cam: P(3.8, 41.0, 1.25), alvo: P(8.1, 27.5, 4.5), lente: 22 },
  { titulo: 'Lateral e garagem', area: 'Abrigo 26,45 m²', fotos: ['lateral-esq', 'lateral-dir'], ext: true,
    texto: 'Abrigo coberto para dois carros, pilares em pedra e a escada aparente atrás do pano de vidro.',
    cam: P(20.5, 33.5, 1.6), alvo: P(8.5, 21.0, 3.3), lente: 22 },
  { titulo: 'Sala de estar', area: 'Sala 35,25 m²', fotos: ['sala-2', 'sala-1'], corta: true,
    texto: 'Pé-direito duplo, painel de mármore com lareira e TV, ripado iluminado e vista direta para a piscina.',
    cam: P(9.3, 23.6, 1.45), alvo: P(9.8, 13.3, 1.2), lente: 18 },
  { titulo: 'Estar e jantar', area: '', fotos: ['sala-1'],
    texto: 'Da mesa de jantar se vê a sala inteira, a escada e o hall. Tudo no mesmo ambiente, sem paredes no caminho.',
    cam: P(8.3, 13.9, 1.55), alvo: P(10.6, 26.5, 1.4), lente: 17 },
  { titulo: 'Cozinha e jantar', area: '35,44 m²', fotos: ['cozinha-1', 'cozinha-2'],
    texto: 'Ilha em madeira com cooktop e banquetas, churrasqueira em pedra, mesa para oito e portas de vidro para a varanda.',
    cam: P(11.65, 16.6, 1.8), alvo: P(4.0, 14.9, 0.75), lente: 17 },
  { titulo: 'Lavanderia', area: '', fotos: ['lavanderia'], corta: true,
    texto: 'Armários do piso ao teto, tanque, espaço para máquina e porta de vidro para o pátio lateral.',
    cam: P(6.35, 21.2, 1.55), alvo: P(3.3, 20.95, 1.25), lente: 17 },
  { titulo: 'Escada e mezanino', area: '', fotos: ['escada'], corta: true,
    texto: 'Pé-direito duplo do hall à piscina. A escada em madeira tem degraus soltos, corrimão preto e leva ao mezanino com guarda-corpo de vidro.',
    cam: P(8.9, 25.9, 2.6), alvo: P(10.0, 10.0, 1.9), lente: 15 },
  { titulo: 'Suíte 01', area: '25,95 m²', fotos: ['closet'], corta: true,
    texto: 'A suíte principal tem closet com portas de vidro iluminadas, painel divisor com TV e sacada privativa de 10,28 m².',
    cam: P(4.8, 15.25, 5.3), alvo: P(8.2, 18.6, 4.3), lente: 15 },
  { titulo: 'Banheiro da suíte 01', area: '9,14 m²', fotos: ['banheiro-suite'], corta: true,
    texto: 'Revestimento em mármore, ducha de teto, bancada dupla com espelhos iluminados e banheira junto à janela.',
    cam: P(10.75, 19.95, 5.95), alvo: P(11.0, 14.2, 3.9), lente: 15, exp: 0.3, joelho: 0.9 },   // mármore branco num cômodo pequeno: luz mais baixa
  { titulo: 'Suíte 02', area: '9,75 m²', fotos: ['suite'], corta: true,
    texto: 'Janela ampla com voil, cabeceira estofada com luz embutida e banheiro próprio de 4,20 m².',
    cam: P(6.2, 20.85, 5.2), alvo: P(3.3, 22.3, 4.4), lente: 15 },
  { titulo: 'Suíte 03', area: '13,50 m²', fotos: ['suite'], corta: true,
    texto: 'Porta de correr para a sacada da frente, cortinas de linho, painel de TV e banheiro de 4,20 m².',
    cam: P(7.0, 25.2, 5.1), alvo: P(5.4, 28.0, 4.55), lente: 13 },
  { titulo: 'Deck e piscina', area: 'Varanda 17,82 m²', fotos: ['fundos-deck'], ext: true, corta: true,
    texto: 'Varanda com churrasqueira, deck de madeira, espreguiçadeiras e piscina de 7 × 3,3 m nos fundos do terreno.',
    cam: P(1.6, 0.9, 1.9), alvo: P(8.0, 15.0, 3.2), lente: 20 },
  { titulo: 'Os fundos', area: '', fotos: ['fundos-piscina'], ext: true,
    texto: 'Cerca viva em volta, gramado e o pôr do sol batendo na fachada dos fundos.',
    cam: P(0.75, 0.55, 3.7), alvo: P(9.0, 16.5, 1.4), lente: 17 },
];const N = PARADAS.length;
const pad = n => String(n).padStart(2, '0');

// ---------- Cena ----------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) { console.warn('Sem WebGL', e); $('#carregando-txt').textContent = 'Seu navegador não abriu o 3D. As fotos e plantas seguem abaixo.'; }
// placa integrada (Intel, Radeon de notebook, celular/tablet, software): com o máximo roda a 3–4 quadros/s, com o leve a 50–60
const PLACA = (() => {
  const gl = renderer?.getContext(), e = gl?.getExtension('WEBGL_debug_renderer_info');
  return gl ? String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : '';
})();
const PLACA_FRACA = /Intel(?!.*Arc)|Radeon(\(TM\))? (Graphics|Vega|\d{3}M)|Mali|Adreno|PowerVR|SwiftShader|llvmpipe|Basic Render/i.test(PLACA);
const LEVE = CELULAR || PLACA_FRACA;
// qualidade: começa no primeiro nível e, se o FPS ficar abaixo de 28, desce um por vez (só desce, para não oscilar)
const DPR = devicePixelRatio || 1;
const NIVEIS = (LEVE
  ? [{ pr: Math.min(DPR, 1.5), ao: CELULAR },                   // celular: oclusão em meia resolução; placa integrada: sem oclusão
     { pr: Math.min(DPR, 1.25), ao: false }, { pr: Math.min(DPR, 1), ao: false }]
  : [{ pr: Math.max(DPR, 2), ao: true },                         // computador: no mínimo 2× (supersampling), com oclusão
     { pr: Math.max(DPR, 1), ao: true }, { pr: Math.max(DPR, 1), ao: false }, { pr: 1, ao: false }])
  .filter((n, i, a) => !i || n.pr !== a[i - 1].pr || n.ao !== a[i - 1].ao);
if (renderer) {
  renderer.setPixelRatio(NIVEIS[0].pr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;   // mais contraste e cor, como as fotos
  if (DEBUG) renderer.info.autoReset = false;                   // painel: soma o quadro inteiro (reflexo, oclusão, vidros), zerado no laço
}
const scene = new THREE.Scene();
const HORIZONTE = new THREE.Color(0xc9c2ba);
scene.fog = new THREE.Fog(HORIZONTE, 90, 330);
const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 700);
camera.layers.enable(1);                                         // camada 1: vidros
const GRAU = Math.PI / 180;
const lente = mm => 2 * Math.atan(18 / mm);                   // campo horizontal de uma lente num sensor de 36 mm

const texLoader = new THREE.TextureLoader();
const ceu = texLoader.load('img/3d/ceu.webp');
const vertSimples = `varying vec3 vN; varying vec3 vP;
  void main() { vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * p; }`;
const mapaCeu = `vec3 ambiente(sampler2D t, vec3 d) {
    return texture2D(t, vec2(atan(d.z, d.x) * 0.15915 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31831 + 0.5)).rgb; }`;
// Céu e vidro saem com a cor final da tela. Quando passam pelo pós-processamento (oclusão) ou pelo reflexo do piso,
// o tom ACES e o sRGB são aplicados depois e desbotariam a cor: aqui ela volta para luz de cena, pela inversa exata
// do ACES do three (mesmas matrizes, curva RRT/ODT resolvida pela equação do 2º grau), e sai na tela igual.
const cenaLinear = { value: 0 }, expoCena = { value: 1 };
const saidaCena = `uniform float cenaLinear, expoCena;
  vec3 paraCena(vec3 d) {
    if (cenaLinear < 0.5) return d;
    vec3 y = min(mix(d / 12.92, pow((d + 0.055) / 1.055, vec3(2.4)), step(0.04045, d)), vec3(0.995));
    vec3 c = clamp(mat3(0.643038, 0.059269, 0.005962, 0.311187, 0.931436, 0.063929, 0.045775, 0.009295, 0.930118) * y, 0.0, 1.01);
    vec3 a = 1.0 - 0.983729 * c, b = 0.0245786 - 0.4329510 * c, k = -(0.000090537 + 0.238081 * c);
    vec3 v = (-b + sqrt(max(b * b - 4.0 * a * k, 0.0))) / (2.0 * a);
    return max(mat3(1.764741, -0.147028, -0.036337, -0.675778, 1.160252, -0.162436, -0.088963, -0.013224, 1.198773) * v, 0.0) * 0.6 / expoCena;
  }`;
// céu: esfera que acompanha a câmera, com o panorama que o Blender usou na luz
const domo = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), new THREE.ShaderMaterial({
  uniforms: { ceu: { value: ceu }, cenaLinear, expoCena }, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: vertSimples,
  fragmentShader: `uniform sampler2D ceu; varying vec3 vN; varying vec3 vP; ${mapaCeu} ${saidaCena}
    void main() { vec3 d = normalize(vP - cameraPosition); gl_FragColor = vec4(paraCena(ambiente(ceu, d)), 1.0); }`,
}));
domo.renderOrder = -10; domo.frustumCulled = false; scene.add(domo);
// chão além do terreno, esmaecendo no horizonte
const chao = new THREE.Mesh(new THREE.CircleGeometry(900, 48), new THREE.MeshBasicMaterial({ color: 0x335b12 }));
chao.rotation.x = -Math.PI / 2; chao.position.set(7, -0.06, 20); scene.add(chao);
// ---------- Árvores 3D (Poly Haven, CC0; preparadas por blender/arvores3d.py) ----------
// img/3d/arvores3d.glb tem uma malha por variante, com a luz do fim de tarde gravada nos vértices (÷ k); assado.json
// traz onde ficam: [variante, x, y, altura, espelho, entorno]. Espelho = reflexo no plano vertical do sol (outra
// silhueta, o lado iluminado não muda). Árvore a menos de 7 m da câmera some (taparia a vista); na órbita, a do
// entorno também some quando fica entre a câmera e a casa.
const alvoArv = { value: new THREE.Vector3() }, coneArv = { value: 1 };
function arvoreQueSome(mat, folha) {
  mat.customProgramCacheKey = () => 'arvore' + (folha ? 'f' : '');
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { alvoArv, coneArv });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aArv; uniform vec3 alvoArv; uniform float coneArv; varying float vSome;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec2 q = aArv.zw - cameraPosition.xz; float dc = length(q);
        vec2 v = alvoArv.xz - cameraPosition.xz; float t = dot(q, v) / max(dot(v, v), 1.0);
        float lat = length(q - v * t) - aArv.y, larg = mix(4.0, 12.0, clamp(t, 0.0, 1.0));
        float frente = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.9, 1.05, t)) * coneArv * aArv.x;
        vSome = smoothstep(6.0, 7.0, dc) * (1.0 - frente * (1.0 - smoothstep(larg, larg + 1.5, lat)));
        if (vSome < 0.002) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSome;')
      .replace('#include <alphatest_fragment>', `${folha ? `
        // folha: de longe o mipmap tira alpha do recorte e a folha encolhe até sumir; repõe conforme o nível do mip
        { vec2 ts = vec2(textureSize(map, 0)), dx = dFdx(vMapUv * ts), dy = dFdy(vMapUv * ts);
          diffuseColor.a *= 1.0 + 0.25 * max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))); }` : ''}
        #include <alphatest_fragment>
        if (vSome < 0.999 && fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) > vSome) discard;`);
  };
}
async function plantarArvores(lista, sol) {
  if (!lista?.length) return;
  const [gltf, alt] = await Promise.all([gltfLoader.loadAsync(LEVE ? 'img/3d/arvores3d-m.glb' : 'img/3d/arvores3d.glb'),
    fetch('img/3d/arvores3d.json').then(r => r.json())]);
  const d = new THREE.Vector2(sol[0], -sol[1]).normalize(), nx = -d.y, nz = d.x;        // Blender Y = −y da planta
  const espelho = new THREE.Matrix4().set(1 - 2 * nx * nx, 0, -2 * nx * nz, 0, 0, 1, 0, 0, -2 * nx * nz, 0, 1 - 2 * nz * nz, 0, 0, 0, 0, 1);
  const porVar = {};
  for (const a of lista) if (alt[a[0]]) (porVar[a[0]] ||= []).push(a);
  const M = new THREE.Matrix4(), E = new THREE.Matrix4();
  gltf.scene.updateMatrixWorld(true);                            // a malha quantizada (meshopt) volta ao tamanho pela matriz do nó
  for (const [v, ts] of Object.entries(porVar)) {
    const k = alt[v].k, partes = [];
    gltf.scene.getObjectByName(v)?.traverse(o => { if (o.isMesh) partes.push(o); });
    const dados = new Float32Array(ts.length * 4);              // entorno, raio da copa (≈ 0,4 × altura), x, y da árvore
    ts.forEach(([, x, y, h, , entorno], i) => dados.set([entorno, h * 0.4, x, y], i * 4));
    for (const p of partes) {
      const folha = p.material.transparent || p.material.alphaTest > 0;      // folhas: alphaMode BLEND/MASK no glb
      const mat = new THREE.MeshBasicMaterial({ map: p.material.map, vertexColors: true, side: THREE.DoubleSide, color: new THREE.Color(k, k, k),
        ...(folha ? { alphaTest: 0.5, alphaToCoverage: true } : {}) });
      if (mat.map) { mat.map.anisotropy = maxAniso; soltarCopia(mat.map); }
      arvoreQueSome(mat, folha); assados.push([mat, k, false]); tingir(assados.at(-1));
      const g = p.geometry; g.setAttribute('aArv', new THREE.InstancedBufferAttribute(dados, 4));
      const m = new THREE.InstancedMesh(g, mat, ts.length); m.frustumCulled = false;
      ts.forEach(([, x, y, h, esp], i) => {
        M.makeTranslation(x, 0, y); if (esp) M.multiply(espelho);
        m.setMatrixAt(i, M.multiply(E.makeScale(h / alt[v].h, h / alt[v].h, h / alt[v].h)).multiply(p.matrixWorld));
      });
      scene.add(m);
    }
  }
}

// com a oclusão ligada o vidro é desenhado depois do tom de tela (passoVidro), misturado na cor final como sempre foi;
// a profundidade da cena vem do N8AO e o teste de profundidade é feito aqui
const profVidro = { profCena: { value: null }, telaPx: { value: new THREE.Vector2(1, 1) }, usarProf: { value: 0 } }, vidros = [];
const vidro = janela => new THREE.ShaderMaterial({
  uniforms: {
    ceu: { value: ceu }, ...profVidro,
    tinta: { value: janela ? new THREE.Vector3(0.3, 0.37, 0.38) : new THREE.Vector3(0.75, 0.82, 0.8) },
    base: { value: janela ? 0.22 : 0.12 }, reflexo: { value: janela ? 0.55 : 0.5 }, cenaLinear, expoCena,
  },
  vertexShader: vertSimples,
  fragmentShader: `uniform sampler2D ceu; uniform vec3 tinta; uniform float base, reflexo; varying vec3 vN; varying vec3 vP; ${mapaCeu} ${saidaCena}
    uniform sampler2D profCena; uniform vec2 telaPx; uniform float usarProf;
    void main() {
      if (usarProf > 0.5 && gl_FragCoord.z > texture2D(profCena, gl_FragCoord.xy / telaPx).r) discard;
      vec3 v = normalize(vP - cameraPosition), n = normalize(vN);
      if (dot(n, v) > 0.0) n = -n;
      vec3 r = reflect(v, n);
      float f = pow(1.0 - clamp(-dot(n, v), 0.0, 1.0), 5.0);
      gl_FragColor = vec4(paraCena(mix(tinta, ambiente(ceu, r), clamp(reflexo * (0.3 + 0.7 * f), 0.0, 1.0))), mix(base, 1.0, f));
    }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
});

// ---------- Carregamento ----------
// A casa vem em partes (scripts/otimizar-3d.mjs): a estrutura (paredes, pisos, jardim, carro) e os móveis de cada
// cômodo. Primeiro chegam a estrutura, as árvores e as partes que a vista de agora mostra; depois as das paradas
// vizinhas. No computador o resto vem em seguida e fica; no celular só ficam a parada atual e as vizinhas.
// Enquanto a parte de um cômodo não chega, a foto do ambiente segura a tela.
const barra = $('#barra'), carregandoEl = $('#carregando');
let feito = 0, total = 1;
const progresso = () => { barra.style.width = Math.min(100, (feito / total) * 100) + '%'; };
const maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 1;
const ktx2 = new KTX2Loader().setTranscoderPath('https://unpkg.com/three@0.184.0/examples/jsm/libs/basis/');
if (renderer) ktx2.detectSupport(renderer);
const gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx2);
const PASTA_CASA = LEVE ? 'img/3d/casa-m/' : 'img/3d/casa/';
// img/3d/vistas.json (scripts/vistas.py): que partes cada parada mostra, medido desenhando a parada sem cada parte,
// olhando ao redor como o arrastar deixa; "agua": a piscina aparece. Sem o arquivo, toda parada pede a casa inteira.
let assado, formatos, todas;                                   // assado.json, tex/texturas.json (ktx2 ou webp), nomes das partes
const partes = {};

async function carregarTextura(nome) {                         // qualidade máxima: resolução do bake também no celular
  const t = formatos[nome] === 'ktx2' ? await ktx2.loadAsync(`img/3d/tex/${nome}.ktx2`) : await texLoader.loadAsync(`img/3d/tex/${nome}.webp`);
  t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = maxAniso;
  return soltarCopia(t);
}
// KTX2: depois de enviada à placa de vídeo, o three guardaria a cópia transcodificada na memória do navegador
function soltarCopia(t) {
  if (!t?.isCompressedTexture) return t;
  t.userData.bytes ??= t.mipmaps.reduce((s, m) => s + m.data.byteLength, 0);   // a mesma textura pode vir de duas folhagens
  t.onUpdate = () => { t.mipmaps = []; t.onUpdate = null; };
  return t;
}

async function carregarParte(p, conta) {
  const gltf = await gltfLoader.loadAsync(`${PASTA_CASA}${p}.glb`);
  const malhas = [];
  gltf.scene.traverse(o => { if (o.isMesh) malhas.push(o); });
  const grupo = new THREE.Group(); grupo.name = p;
  await Promise.all(malhas.map(async m => {
    const nome = m.name;
    if (nome === 'casa_vidro' || nome === 'casa_guarda_corpo') {
      m.geometry = m.geometry.toNonIndexed(); m.geometry.computeVertexNormals();
      m.material = vidro(nome === 'casa_vidro'); m.renderOrder = 2; m.layers.set(1); vidros.push(m.material);
    } else {
      const k = assado.escalas[nome] ?? 1;                 // a textura guarda luz / k em 8 bits
      m.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k) });
      assados.push([m.material, k, /^casa_luz/.test(nome)]); tingir(assados.at(-1));
      if (!/^casa_(luz|fogo|agua)/.test(nome)) suavizarBrilho(m.material);
      if (PISOS[nome] !== undefined) { pisoPolido(m.material, PISOS[nome]); malhaPiso[PISOS[nome]] = m; }
      if (nome === 'carro') { m.geometry.computeVertexNormals(); pintura(m.material); }
      try { m.material.map = await carregarTextura(nome); m.material.needsUpdate = true; }
      catch { console.warn('Sem textura para', nome); }
      if (nome === 'casa_agua') agua(m.material);
    }
    m.matrixAutoUpdate = false; m.updateMatrix();
    grupo.add(m);
    if (conta) { feito += 1 / malhas.length; progresso(); }
  }));
  return grupo;
}

function descartarParte(p) {                                   // celular: devolve a memória de um cômodo longe da câmera
  const g = partes[p], mats = new Set();
  delete partes[p]; scene.remove(g);
  g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); mats.add(o.material); } });
  for (let i = assados.length - 1; i >= 0; i--) if (mats.has(assados[i][0])) assados.splice(i, 1);
  sujo = true;
}

function partesDesejadas() {                                   // em ordem: a vista atual, o resto da parada, as vizinhas
  if (modo === 'orbita') return todas;
  const r = [...PARADAS[idx].partes, ...PARADAS[idx].amplas];
  for (const j of [idx + 1, idx - 1]) if (PARADAS[j]) r.push(...PARADAS[j].amplas);
  return [...new Set(r)];
}
let buscando = false;
async function atualizarPartes() {
  if (!pronto || buscando) return;
  const quero = partesDesejadas();
  if (CELULAR) for (const p of Object.keys(partes)) if (p !== 'estrutura' && !quero.includes(p)) descartarParte(p);
  const prox = (CELULAR ? quero : [...quero, ...todas]).find(p => !partes[p]);
  if (!prox) return;
  buscando = true;
  try { partes[prox] = await carregarParte(prox); scene.add(partes[prox]); sujo = true; }
  catch (e) { console.warn('Parte do 3D não carregou', prox, e); partes[prox] = new THREE.Group(); }
  buscando = false;
  verFoto(); atualizarPartes();
}
function verFoto() {                                           // 3D (ou o cômodo) ainda chegando: a foto do ambiente segura a tela
  const falta = modo === 'parada' && (!pronto || PARADAS[idx].partes.some(p => !partes[p]));
  const src = `img/fotos/${PARADAS[idx].fotos[0]}.webp`;
  if (falta && fotoParada.getAttribute('src') !== src) fotoParada.src = src;
  fotoParada.classList.toggle('on', falta);
}

async function carregarCasa() {
  const json = u => fetch(u).then(r => r.json());
  let vistas;
  [assado, formatos, todas, vistas] = await Promise.all([json('img/3d/assado.json'), json('img/3d/tex/texturas.json'),
    json('img/3d/partes.json'), json('img/3d/vistas.json').catch(() => null)]);
  const resto = todas.filter(p => p !== 'estrutura');
  PARADAS.forEach((s, i) => { const v = vistas?.[i]; Object.assign(s, { partes: v?.partes ?? resto, amplas: v?.amplas ?? resto, agua: s.ext && (v?.agua ?? true) }); });
  const primeiras = ['estrutura', ...(modo === 'orbita' ? resto : PARADAS[idx].partes)];
  total = primeiras.length + 1;
  const [grupos] = await Promise.all([Promise.all(primeiras.map(p => carregarParte(p, true))),
    plantarArvores(assado.arvores3d, assado.sol).then(() => { feito++; progresso(); })]);
  primeiras.forEach((p, k) => { partes[p] = grupos[k]; scene.add(grupos[k]); });
}

// água da piscina: a luz gravada continua por baixo; por cima, o desenho ondulado do fundo e o reflexo do céu, em movimento
const tempoAgua = { value: 0 };
// dentro de casa a luz gravada perto das fitas de LED passa muito do resto do cômodo: acima do joelho o brilho é
// comprimido aos poucos (a cor fica, só a intensidade cede); as próprias fitas de LED ficam de fora
const JOELHO = 1.2, compressao = { value: 0 }, joelho = { value: JOELHO }, teto = { value: JOELHO * 2 };
function suavizarBrilho(mat) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { compressao, joelho, teto });
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float compressao, joelho, teto;')
      .replace('#include <map_fragment>', `#include <map_fragment>
      float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
      float nova = lum > joelho ? joelho + (lum - joelho) / (1.0 + (lum - joelho) / (teto - joelho)) : lum;
      diffuseColor.rgb *= mix(1.0, nova / max(lum, 1e-4), compressao);`);
  };
}

function agua(mat) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.tempo = tempoAgua; sh.uniforms.ceu = { value: ceu };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vMundo; uniform float tempo; uniform sampler2D ceu; ${mapaCeu}
      float ondas(vec2 p, float t) {
        float v = 0.0;
        for (int i = 0; i < 3; i++) {
          p += vec2(sin(p.y * 1.3 + t * 0.7), cos(p.x * 1.5 - t * 0.6)) * 0.45;
          v += abs(sin(p.x * 1.9 + p.y * 1.2 + t * 0.3));
        }
        return v / 3.0;
      }`).replace('#include <map_fragment>', `#include <map_fragment>
      vec2 pa = vMundo.xz * 2.2;
      float c = ondas(pa, tempo), cx = ondas(pa + vec2(0.05, 0.0), tempo), cz = ondas(pa + vec2(0.0, 0.05), tempo);
      diffuseColor.rgb *= vec3(0.45, 0.9, 1.0) * (0.72 + 1.3 * pow(1.0 - c, 6.0));
      vec3 v = normalize(vMundo - cameraPosition), n = normalize(vec3((c - cx) * 1.5, 1.0, (c - cz) * 1.5));
      float f = 0.04 + 0.96 * pow(1.0 - clamp(-dot(v, n), 0.0, 1.0), 5.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, pow(ambiente(ceu, reflect(v, n)), vec3(2.2)), clamp(f * 0.8, 0.0, 0.38));`);
  };
}

// pintura do carro: a luz gravada é fosca; por cima, o reflexo do céu cresce nas bordas (fresnel), como verniz
function pintura(mat) {
  const antes = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    antes?.(sh, r);
    sh.uniforms.ceu = { value: ceu };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo; varying vec3 vNormalMundo;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvMundo = (modelMatrix * vec4(transformed, 1.0)).xyz; vNormalMundo = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vMundo; varying vec3 vNormalMundo; uniform sampler2D ceu; ${mapaCeu}`)
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
      vec3 v = normalize(vMundo - cameraPosition), n = normalize(vNormalMundo);
      n *= sign(-dot(v, n) + 1e-4);
      float f = 0.05 + 0.95 * pow(1.0 - clamp(-dot(v, n), 0.0, 1.0), 5.0);
      float claro = smoothstep(0.05, 0.5, dot(diffuseColor.rgb, vec3(0.3333)));      // lataria clara reflete; pneu e plástico preto quase nada
      diffuseColor.rgb = mix(diffuseColor.rgb, pow(ambiente(ceu, reflect(v, n)), vec3(2.2)) * 1.4, clamp(f, 0.0, 0.45) * mix(0.15, 1.0, claro));`);
  };
  mat.customProgramCacheKey = () => 'pintura';
}

// ---------- Piso polido: reflexo em tempo real por cima da luz gravada ----------
// O bake guarda só a luz difusa; o brilho do porcelanato polido (rugosidade ~0,08, como nas fotos) é desenhado aqui.
// Como o Reflector do three: a cena é desenhada de novo por uma câmera espelhada no plano do piso, com o plano próximo
// oblíquo (nada abaixo do piso aparece), em meia resolução e com mipmaps (o nível do mip borra o reflexo de leve); o
// piso mistura esse reflexo pelo fresnel. Só dentro de casa, e só no piso do andar da câmera.
const PISOS = { casa_piso: 0.45, casa_piso2: 3.67 };          // topo do piso: térreo (PISO0) e superior (S1 + 2 cm)
const rtReflexo = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
const reflexo = { mapa: { value: rtReflexo.texture }, matriz: { value: new THREE.Matrix4() }, altura: { value: -99 }, forca: { value: 0 } };
const camReflexo = new THREE.PerspectiveCamera(), malhaPiso = {};
camReflexo.layers.enable(1);
const semReflexo = new THREE.DataTexture(new Uint8Array(4), 1, 1); semReflexo.needsUpdate = true;   // o outro piso não pode ler o alvo enquanto ele é desenhado
function pisoPolido(mat, altura) {
  const antes = mat.onBeforeCompile, minha = { value: altura };
  mat.onBeforeCompile = (sh, r) => {
    antes?.(sh, r);
    Object.assign(sh.uniforms, { reflexoMapa: reflexo.mapa, reflexoMatriz: reflexo.matriz, reflexoAltura: reflexo.altura, reflexoForca: reflexo.forca, alturaPiso: minha });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPiso;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvPiso = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vPiso; uniform sampler2D reflexoMapa; uniform mat4 reflexoMatriz; uniform float reflexoAltura, reflexoForca, alturaPiso;`)
      .replace('#include <envmap_fragment>', `#include <envmap_fragment>
      float noPlano = reflexoForca * step(abs(alturaPiso - reflexoAltura), 0.01) * step(abs(vPiso.y - alturaPiso), 0.004);   // só a face de cima
      if (noPlano > 0.0) {
        vec4 pr = reflexoMatriz * vec4(vPiso, 1.0);
        vec3 refl = texture2D(reflexoMapa, pr.xy / pr.w, 1.0).rgb;
        float f = 0.05 + 0.95 * pow(1.0 - abs(normalize(vPiso - cameraPosition).y), 5.0);   // fresnel de porcelanato (F0 ≈ 0,05)
        outgoingLight = mix(outgoingLight, refl, f * noPlano);
      }`);
  };
  mat.customProgramCacheKey = () => 'piso';
}
const NORMAL_PISO = new THREE.Vector3(0, 1, 0), _plano = new THREE.Plane(), _q = new THREE.Vector4(), _corte = new THREE.Vector4();
const _rot = new THREE.Matrix4(), _alvoR = new THREE.Vector3(), _tamR = new THREE.Vector2();
function refletir() {
  if (reflexo.forca.value < 0.01) return;
  const h = camera.position.y > PISOS.casa_piso2 + 0.3 ? PISOS.casa_piso2 : PISOS.casa_piso;
  reflexo.altura.value = h;
  renderer.getDrawingBufferSize(_tamR);
  const w = Math.max(1, Math.round(_tamR.x / 2)), a = Math.max(1, Math.round(_tamR.y / 2));
  if (rtReflexo.width !== w || rtReflexo.height !== a) rtReflexo.setSize(w, a);
  camera.updateMatrixWorld();
  _rot.extractRotation(camera.matrixWorld);
  _alvoR.set(0, 0, -1).applyMatrix4(_rot).add(camera.position); _alvoR.y = 2 * h - _alvoR.y;
  camReflexo.position.copy(camera.position); camReflexo.position.y = 2 * h - camera.position.y;
  camReflexo.up.set(0, 1, 0).applyMatrix4(_rot).reflect(NORMAL_PISO);
  camReflexo.lookAt(_alvoR); camReflexo.updateMatrixWorld();
  camReflexo.projectionMatrix.copy(camera.projectionMatrix);
  reflexo.matriz.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
    .multiply(camReflexo.projectionMatrix).multiply(camReflexo.matrixWorldInverse);
  // plano próximo oblíquo (terathon.com/code/oblique.html), como no Reflector: corta tudo abaixo do piso
  _plano.setFromNormalAndCoplanarPoint(NORMAL_PISO, _alvoR.set(0, h, 0)).applyMatrix4(camReflexo.matrixWorldInverse);
  _corte.set(_plano.normal.x, _plano.normal.y, _plano.normal.z, _plano.constant);
  const e = camReflexo.projectionMatrix.elements;
  _q.set((Math.sign(_corte.x) + e[8]) / e[0], (Math.sign(_corte.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
  _corte.multiplyScalar(2 / _corte.dot(_q));
  e[2] = _corte.x; e[6] = _corte.y; e[10] = _corte.z + 1; e[14] = _corte.w;
  camReflexo.projectionMatrixInverse.copy(camReflexo.projectionMatrix).invert();
  const piso = malhaPiso[h];
  if (piso) piso.visible = false;
  domo.position.copy(camReflexo.position);
  reflexo.mapa.value = semReflexo; const linearAntes = cenaLinear.value; cenaLinear.value = 1;
  renderer.setRenderTarget(rtReflexo); renderer.render(scene, camReflexo); renderer.setRenderTarget(null);
  reflexo.mapa.value = rtReflexo.texture; cenaLinear.value = linearAntes;
  domo.position.copy(camera.position);
  if (piso) piso.visible = true;
}

// ---------- Oclusão de ambiente em tela (N8AO) + SMAA no fim da cadeia ----------
// Ligada desde a abertura (aprovada em 2026-12-21). window.__casa.oclusao(false) desliga, para comparar.
let composer = null;
async function oclusao(liga) {
  composer?.dispose(); composer = null; sujo = true;
  if (!liga) return;
  const [{ EffectComposer }, { N8AOPass }, { OutputPass }, { SMAAPass }, { Pass }] = await Promise.all([
    import('three/addons/postprocessing/EffectComposer.js'), import('n8ao'),
    import('three/addons/postprocessing/OutputPass.js'), import('three/addons/postprocessing/SMAAPass.js'),
    import('three/addons/postprocessing/Pass.js')]);
  const c = new EffectComposer(renderer);
  const ao = new N8AOPass(scene, camera, innerWidth, innerHeight);           // desenha a cena e aplica a oclusão
  Object.assign(ao.configuration, { aoRadius: 0.6, distanceFalloff: 0.5, intensity: 2.5, gammaCorrection: false, halfRes: CELULAR });
  const passoVidro = new Pass(); passoVidro.needsSwap = false;
  passoVidro.render = (r, escrita, leitura) => {                 // vidros por cima da imagem já em cor de tela
    profVidro.profCena.value = ao.beautyRenderTarget.depthTexture;
    profVidro.telaPx.value.set(leitura.width, leitura.height); profVidro.usarProf.value = 1; cenaLinear.value = 0;
    for (const m of vidros) m.depthTest = false;
    const camadas = camera.layers.mask, limpa = r.autoClear;
    camera.layers.set(1); r.autoClear = false; r.setRenderTarget(leitura); r.render(scene, camera);
    camera.layers.mask = camadas; r.autoClear = limpa;
    for (const m of vidros) m.depthTest = true;
    profVidro.usarProf.value = 0; cenaLinear.value = 1;
  };
  c.addPass(ao); c.addPass(new OutputPass()); c.addPass(passoVidro); c.addPass(new SMAAPass());
  c.setSize(innerWidth, innerHeight);
  composer = c; sujo = true;
}

// ---------- Câmera: poses e movimento ----------
const ALVO_ORBITA = new THREE.Vector3(7, 3.2, 21);
const orbita = { az: 0.25, el: 17 * GRAU, dist: 37 };          // começa com a casa livre de árvores na frente (casa com a capa)
let desloc = innerWidth / innerHeight > 1.25 ? 0.2 : 0, deslocY = innerWidth / innerHeight < 0.9 ? 0.32 : 0;                                                 // quanto a casa se afasta do texto (fração da largura)
const olhar = { yaw: 0, pitch: 0, vyaw: 0, vpitch: 0 };         // olhar ao redor numa parada
let modo = 'orbita', idx = 0, pronto = false;
const pose = (p, t, fov) => ({ p: p.clone(), t: t.clone(), fov });

function poseOrbita() {
  const { az, el, dist } = orbita;
  const p = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(ALVO_ORBITA);
  return pose(p, ALVO_ORBITA, lente(34));
}
const poseParada = i => { const s = PARADAS[i]; return pose(s.cam, s.alvo, lente(s.lente)); };
const destino = () => modo === 'orbita' ? poseOrbita() : poseParada(idx);

let cur = poseOrbita(), tw = null;
const suave = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
function irPara(corta) {
  const de = pose(cur.p, cur.t, cur.fov);
  if (reduce) { tw = null; return; }
  if (corta) {                                                   // atravessaria paredes: escurece, troca e clareia
    fade.classList.add('on');
    tw = { corte: performance.now() + 380, de };
    return;
  }
  fade.classList.remove('on');                                   // um corte interrompido não pode deixar a tela escura
  tw = { de, t0: performance.now(), dur: 2300 };
}
const mix = (a, b, k) => a + (b - a) * k;
function passoCamera(agora) {
  const para = destino();
  if (!tw) { cur = para; return; }
  if (tw.corte !== undefined) {
    if (agora < tw.corte) { return; }
    fade.classList.remove('on'); tw = null; cur = para; return;
  }
  const k = suave(Math.min(1, (agora - tw.t0) / tw.dur));
  cur = pose(tw.de.p.clone().lerp(para.p, k), tw.de.t.clone().lerp(para.t, k), mix(tw.de.fov, para.fov, k));
  if (k >= 1) tw = null;
}

const dir = new THREE.Vector3(), eixo = new THREE.Vector3(0, 1, 0), alvoFinal = new THREE.Vector3();
function aplicarCamera() {
  const aspecto = camera.aspect;
  // horizontal → vertical; em tela estreita sobe um pouco o campo para não fechar demais
  let vfov = 2 * Math.atan(Math.tan(cur.fov / 2) / (16 / 9));       // tela mais larga que 16:9 mostra mais dos lados, mesma altura das fotos
  if (aspecto < 1) vfov *= 1.22;
  camera.fov = vfov / GRAU;
  camera.near = modo === 'orbita' && !tw ? 0.5 : 0.05;           // de longe, plano próximo maior: mais precisão de profundidade (sem faces piscando)
  camera.position.copy(cur.p);
  dir.copy(cur.t).sub(cur.p);
  if (modo === 'parada' && !tw) {
    const len = dir.length();
    dir.applyAxisAngle(eixo, olhar.yaw);
    dir.y += Math.tan(olhar.pitch) * Math.hypot(dir.x, dir.z);
    dir.setLength(len);
  }
  alvoFinal.copy(cur.p).add(dir);
  camera.lookAt(alvoFinal);
  const w = innerWidth, h = innerHeight, alvoDesloc = modo === 'orbita' && aspecto > 1.25 ? 0.2 : 0;
  const alvoDeslocY = modo === 'orbita' && aspecto < 0.9 ? 0.32 : 0;          // celular: a casa sobe, o texto fica embaixo
  desloc += (alvoDesloc - desloc) * 0.08; deslocY += (alvoDeslocY - deslocY) * 0.08;
  if (Math.abs(alvoDesloc - desloc) + Math.abs(alvoDeslocY - deslocY) > 0.002) sujo = true;
  if (Math.abs(desloc) + Math.abs(deslocY) > 0.002) camera.setViewOffset(w, h, -w * desloc, h * deslocY, w, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}

function tamanho() {
  const w = innerWidth, h = innerHeight;
  if (renderer) renderer.setSize(w, h, false);
  camera.aspect = w / h;
  orbita.dist = w / h < 1 ? 52 : 37;
}
addEventListener('resize', tamanho); tamanho();

// ---------- Interação: arrastar ----------
let arrastando = false, x0 = 0, y0 = 0, ultimaMao = -1e9;
canvas.addEventListener('pointerdown', e => {
  if (e.button !== 0 || !pronto) return;
  arrastando = true; x0 = e.clientX; y0 = e.clientY; canvas.setPointerCapture(e.pointerId);
  document.body.classList.add('arrastando');
  $('#dica').classList.add('some');
});
canvas.addEventListener('pointermove', e => {
  if (!arrastando) return;
  const dx = e.clientX - x0, dy = e.clientY - y0; x0 = e.clientX; y0 = e.clientY;
  ultimaMao = performance.now();
  if (modo === 'orbita') {
    orbita.az -= dx * 0.006; orbita.el = Math.min(42 * GRAU, Math.max(4 * GRAU, orbita.el + dy * 0.003));
  } else if (!tw) {
    olhar.yaw = Math.max(-1.1, Math.min(1.1, olhar.yaw + dx * 0.004));
    olhar.pitch = Math.max(-0.45, Math.min(0.45, olhar.pitch + dy * 0.003));
  }
});
const soltar = () => { arrastando = false; document.body.classList.remove('arrastando'); };
canvas.addEventListener('pointerup', soltar); canvas.addEventListener('pointercancel', soltar);

// ---------- Rolagem → modo e parada ----------
const cartao = $('#cartao'), passoEl = $('#c-passo'), areaEl = $('#c-area'), tituloEl = $('#c-titulo'), textoEl = $('#c-texto'), fotosEl = $('#c-fotos');
const pontosEl = $('#pontos'), ant = $('#ant'), prox = $('#prox');
const MARCO = 0.85;                                             // altura de cada parada, em telas
for (let i = 0; i < N; i++) { const d = document.createElement('div'); d.className = 'marco'; $('#marcos').append(d); }
pontosEl.innerHTML = PARADAS.map((s, i) => `<button type="button" data-i="${i}" aria-label="${pad(i + 1)}. ${s.titulo}"></button>`).join('');

function mostrarParada(i) {
  const s = PARADAS[i];
  passoEl.textContent = `${pad(i + 1)} / ${pad(N)}`;
  areaEl.textContent = s.area; tituloEl.textContent = s.titulo; textoEl.textContent = s.texto;
  fotosEl.innerHTML = s.fotos.map(f => `<button type="button" data-foto="${f}" aria-label="Ampliar foto: ${s.titulo}"><img src="img/fotos/${f}-p.webp" alt="${s.titulo}" loading="lazy"></button>`).join('');
  pontosEl.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === i));
  ant.disabled = i === 0; prox.disabled = i === N - 1;
}
mostrarParada(0);

function aoRolar() {
  const vh = innerHeight, r = percurso.getBoundingClientRect();
  const dentro = r.top < vh * 0.55 && r.bottom > vh * 0.45;
  document.body.classList.toggle('no-percurso', dentro);
  topo.classList.toggle('solido', corpo.getBoundingClientRect().top < 60);
  const novoModo = r.top > vh * 0.55 ? 'orbita' : 'parada';
  const novoIdx = Math.max(0, Math.min(N - 1, Math.floor((vh * 0.5 - r.top) / (MARCO * vh))));
  if (novoModo === modo && (novoModo === 'orbita' || novoIdx === idx)) return;
  const anterior = modo === 'parada' ? PARADAS[idx] : null;
  const corta = novoModo === 'parada' && (PARADAS[novoIdx].corta || (anterior && anterior.corta && PARADAS[novoIdx].ext !== anterior.ext));
  modo = novoModo;
  if (modo === 'parada') { idx = novoIdx; mostrarParada(idx); olhar.yaw = olhar.pitch = 0; }
  if (pronto) orbita.az = Math.atan2(cur.p.x - ALVO_ORBITA.x, cur.p.z - ALVO_ORBITA.z);
  verFoto(); atualizarPartes();
  irPara(corta && pronto);
}
addEventListener('scroll', aoRolar, { passive: true });

function irParaParada(i) {
  const vh = innerHeight;
  const topoAlvo = percurso.getBoundingClientRect().top + scrollY + (i + 0.5) * MARCO * vh - vh * 0.5;
  scrollTo({ top: topoAlvo, behavior: reduce ? 'auto' : 'smooth' });
}
// celular: a legenda recolhe numa barra (continua recolhida ao trocar de parada, até tocar de novo)
$('#c-ocultar').addEventListener('click', e => {
  const recolhido = cartao.classList.toggle('recolhido');
  e.currentTarget.setAttribute('aria-expanded', String(!recolhido));
  e.currentTarget.setAttribute('aria-label', recolhido ? 'Mostrar legenda' : 'Ocultar legenda');
});
ant.addEventListener('click', () => irParaParada(Math.max(0, idx - 1)));
prox.addEventListener('click', () => irParaParada(Math.min(N - 1, idx + 1)));
pontosEl.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) irParaParada(Number(b.dataset.i)); });
addEventListener('keydown', e => {
  if (!document.body.classList.contains('no-percurso') || e.target.closest('input,textarea')) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown' && e.altKey) irParaParada(Math.min(N - 1, idx + 1));
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' && e.altKey) irParaParada(Math.max(0, idx - 1));
});

// ---------- Laço ----------
let ultimo = performance.now(), sujo = true, ultimoDesenho = 0;
// clima: dentro de casa a luz fica mais baixa e amarelada (luz quente de sanca, como nas fotos); fora, neutra
const assados = [];
const CLIMA_FORA = { exp: 0.9, cor: new THREE.Color(1, 1, 1), comp: 0, led: 1, tomLed: new THREE.Color(1, 1, 1) },
  CLIMA_DENTRO = { exp: 0.38, cor: new THREE.Color(1, 0.92, 0.8), comp: 1, led: 0.25, tomLed: new THREE.Color(1, 0.75, 0.5) };   // LED: mais fraco e âmbar
let led = 1;
const clima = { exp: CLIMA_FORA.exp, cor: CLIMA_FORA.cor.clone(), tomLed: CLIMA_FORA.tomLed.clone() };
function tingir([mat, k, eLed]) {
  mat.color.copy(clima.cor).multiplyScalar(k);
  if (eLed) mat.color.multiply(clima.tomLed).multiplyScalar(led);       // painéis e fitas de LED: mais suaves e âmbar dentro
}
function passoClima(dt) {
  const dentro = modo === 'parada' && !PARADAS[idx].ext, alvo = dentro ? CLIMA_DENTRO : CLIMA_FORA;
  const exp = (dentro && PARADAS[idx].exp) || alvo.exp, jo = (dentro && PARADAS[idx].joelho) || JOELHO;   // cômodo claro demais pode pedir menos
  const d = Math.abs(exp - clima.exp) + Math.abs(alvo.cor.g - clima.cor.g) + Math.abs(alvo.cor.b - clima.cor.b) + Math.abs(alvo.comp - compressao.value) + Math.abs(alvo.led - led) + Math.abs(jo - joelho.value);
  if (d < 1e-3) return;
  const a = Math.min(1, dt * 2.5);
  joelho.value += (jo - joelho.value) * a; teto.value = joelho.value * 2;
  clima.exp += (exp - clima.exp) * a; clima.cor.lerp(alvo.cor, a); compressao.value += (alvo.comp - compressao.value) * a; led += (alvo.led - led) * a; clima.tomLed.lerp(alvo.tomLed, a);
  renderer.toneMappingExposure = clima.exp;
  for (const a of assados) tingir(a);
  sujo = true;
}
addEventListener('resize', () => { sujo = true; composer?.setSize(innerWidth, innerHeight); });
const VEL = (Math.PI * 2) / 75;                                 // uma volta em 75 s
function laco(agora) {
  requestAnimationFrame(laco);
  const dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;
  if (!renderer || !pronto || corpo.getBoundingClientRect().top <= 0) return;     // a página já cobriu a cena
  if (modo === 'orbita' && !arrastando && !reduce && !CAPA && agora - ultimaMao > 5000) orbita.az += VEL * dt;
  if (modo === 'parada' && !arrastando && !tw && !reduce && agora - ultimaMao > 2500) {   // solta devagar: volta ao enquadramento
    olhar.yaw *= Math.pow(0.35, dt); olhar.pitch *= Math.pow(0.35, dt);
  }
  passoClima(dt);
  const cone = modo === 'orbita' ? 1 : 0;                        // árvores do entorno somem no caminho da casa só na órbita
  if (coneArv.value !== cone) {
    coneArv.value += (cone - coneArv.value) * Math.min(1, dt * 3);
    if (Math.abs(cone - coneArv.value) < 0.01) coneArv.value = cone;
    sujo = true;
  }
  const brilhoPiso = !LEVE && modo === 'parada' && !PARADAS[idx].ext ? 1 : 0;    // reflexo do piso polido: só dentro de casa, fora do perfil leve
  if (reflexo.forca.value !== brilhoPiso) {
    reflexo.forca.value += (brilhoPiso - reflexo.forca.value) * Math.min(1, dt * 4);
    if (Math.abs(brilhoPiso - reflexo.forca.value) < 0.01) reflexo.forca.value = brilhoPiso;
    sujo = true;
  }
  // câmera parada: só redesenha se algo mudou (poupa bateria e placa de vídeo). Lá fora, com a piscina na tela, a água
  // continua andando, a 30 quadros/s; dentro de casa nada se mexe
  const girando = modo === 'orbita' && !arrastando && !reduce && !CAPA && agora - ultimaMao > 5000;
  const parado = !tw && !arrastando && !girando && Math.abs(olhar.yaw) + Math.abs(olhar.pitch) < 1e-4;
  if (parado && !sujo && DEBUG !== 'continuo') {
    const agua = modo === 'orbita' || PARADAS[idx].agua;
    if (!agua || agora - ultimoDesenho < 32) return;
  }
  sujo = false; ultimoDesenho = agora;
  if (DEBUG) renderer.info.reset();
  if (Math.abs(olhar.yaw) + Math.abs(olhar.pitch) < 1e-4) olhar.yaw = olhar.pitch = 0;
  tempoAgua.value = reduce ? 0 : agora / 1000;
  passoCamera(agora);
  aplicarCamera();
  domo.position.copy(camera.position);
  alvoArv.value.copy(cur.t);                                     // árvores do entorno: o caminho até o alvo fica livre (só na órbita)
  cenaLinear.value = composer ? 1 : 0; expoCena.value = renderer.toneMappingExposure;
  refletir();
  if (composer) { camera.layers.disable(1); composer.render(); camera.layers.enable(1); } else renderer.render(scene, camera);
  ajustarQualidade(agora, parado);
  if (DEBUG) quadroDebug(agora);
}
requestAnimationFrame(laco);

// ---------- A qualidade cede sozinha se o FPS cair (NIVEIS, lá em cima; só desce, para não ficar oscilando) ----------
let nivel = 0, ultimoQuadro = 0, esperaAjuste = Infinity, somaIntervalos = 0;
const intervalos = [];
function ajustarQualidade(agora, parado) {
  if (parado) { ultimoQuadro = 0; return; }                    // só conta quadros seguidos com a câmera andando
  const d = agora - ultimoQuadro; ultimoQuadro = agora;
  if (d < 1000) { intervalos.push(d); somaIntervalos += d; }    // mais de 1 s é aba escondida ou engasgo, não o ritmo
  if (somaIntervalos < 1500 || intervalos.length < 5) return;  // janela de 1,5 s: decide rápido até a 3 quadros/s
  const mediana = intervalos.sort((a, b) => a - b)[intervalos.length >> 1]; intervalos.length = 0; somaIntervalos = 0;
  if (agora < esperaAjuste || mediana < 1000 / 28 || nivel === NIVEIS.length - 1) return;
  nivel++; esperaAjuste = agora + 3000;
  renderer.setPixelRatio(NIVEIS[nivel].pr);
  oclusao(NIVEIS[nivel].ao);                                     // refaz a oclusão na resolução nova, ou desliga
  tamanho(); sujo = true;
}

// ---------- Painel de debug (?debug): mede antes e depois ----------
let painel = null, quadros = [], tempoPronto = 0;
const estat = {};
function memoriaTexturas() {                                     // estimativa do que as texturas ocupam na placa de vídeo
  const vistas = new Set(); let bytes = 0;
  scene.traverse(o => {
    const m = o.material; if (!m) return;
    for (const t of [m.map, m.alphaMap].filter(Boolean)) {
      if (vistas.has(t)) continue; vistas.add(t);
      if (t.isCompressedTexture) bytes += t.userData.bytes ?? t.mipmaps.reduce((s, mm) => s + mm.data.byteLength, 0);
      else if (t.image?.width) bytes += t.image.width * t.image.height * 4 * (t.generateMipmaps === false ? 1 : 4 / 3);
    }
  });
  return bytes;
}
function quadroDebug(agora) {
  quadros.push(agora); while (quadros[0] < agora - 1000) quadros.shift();
  const i = renderer.info, tam = renderer.getDrawingBufferSize(new THREE.Vector2());
  Object.assign(estat, { fps: quadros.length, chamadas: i.render.calls, triangulos: i.render.triangles, geometrias: i.memory.geometries,
    texturas: i.memory.textures, programas: i.programs?.length ?? 0, resolucao: `${tam.x}×${tam.y}`, pixelRatio: renderer.getPixelRatio(),
    ao: !!composer, reflexo: reflexo.forca.value > 0.01, tempoPronto, perfil: `${CELULAR ? 'celular' : PLACA_FRACA ? 'computador leve' : 'computador'}, nível ${nivel}`,
    placa: PLACA.replace(/^ANGLE \(| Direct3D.*$/g, ''), partes: Object.keys(partes).length });
  if (!painel) {
    painel = document.createElement('pre');
    painel.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:9999;margin:0;padding:8px 10px;background:rgba(0,0,0,.72);color:#9f9;font:12px/1.35 ui-monospace,monospace;pointer-events:none;border-radius:6px';
    document.body.append(painel);
  }
  if (!painel.dataset.t || agora - painel.dataset.t > 500) {
    painel.dataset.t = agora; estat.memTexMB = Math.round(memoriaTexturas() / 1048576);
    painel.textContent = `FPS ${estat.fps}${DEBUG === 'continuo' ? ' (contínuo)' : ' (sob demanda)'}\n` +
      `draw calls ${estat.chamadas}\ntriângulos ${estat.triangulos.toLocaleString('pt-BR')}\ngeometrias ${estat.geometrias}\n` +
      `texturas ${estat.texturas} (~${estat.memTexMB} MB)\nprogramas ${estat.programas}\n${estat.resolucao} @ ${estat.pixelRatio}\n` +
      `AO ${estat.ao ? 'sim' : 'não'} · reflexo ${estat.reflexo ? 'sim' : 'não'}\n${estat.perfil} · partes ${estat.partes}\n${estat.placa}\npronto em ${(tempoPronto / 1000).toFixed(1)} s`;
  }
}

// ---------- Página: galeria, lightbox, WhatsApp ----------
const lightbox = $('#lightbox');
document.addEventListener('click', e => {
  const b = e.target.closest('[data-foto]');
  if (!b) return;
  const img = lightbox.firstElementChild;
  img.src = `img/fotos/${b.dataset.foto}.webp`; img.alt = b.querySelector('img')?.alt || '';
  lightbox.showModal();
});
lightbox.addEventListener('click', () => lightbox.close());
const GALERIA = ['fachada', 'lateral-esq', 'lateral-dir', 'fundos-piscina', 'fundos-deck', 'sala-1', 'sala-2', 'cozinha-1', 'cozinha-2', 'escada', 'suite', 'closet', 'banheiro-suite', 'lavanderia'];
const LEGENDA = { fachada: 'Fachada', 'lateral-esq': 'Lateral esquerda', 'lateral-dir': 'Lateral direita', 'fundos-piscina': 'Fundos e piscina', 'fundos-deck': 'Deck e piscina', 'sala-1': 'Sala de estar', 'sala-2': 'Sala de estar', 'cozinha-1': 'Cozinha e jantar', 'cozinha-2': 'Cozinha e jantar', escada: 'Escada', suite: 'Suíte', closet: 'Closet', 'banheiro-suite': 'Banheiro da suíte', lavanderia: 'Lavanderia' };
$('#galeria-grade').innerHTML = GALERIA.map((f, i) =>
  `<button type="button" class="${i % 7 === 0 ? 'larga' : ''}" data-foto="${f}" aria-label="Ampliar: ${LEGENDA[f]}"><img src="img/fotos/${f}-p.webp" alt="${LEGENDA[f]}" loading="lazy"></button>`).join('');
document.querySelectorAll('[data-zap]').forEach(a => { a.href = `https://wa.me/${ZAP}?text=${encodeURIComponent(ZAP_TEXTO)}`; a.target = '_blank'; a.rel = 'noopener'; });
aoRolar();

// ---------- Partida ----------
if (renderer && NIVEIS[0].ao) oclusao(true).catch(e => console.warn('Sem oclusão de ambiente', e));
if (renderer) carregarCasa().then(() => {
  renderer.compile(scene, camera);
  pronto = true; sujo = true; carregandoEl.classList.add('fim'); tempoPronto = performance.now(); esperaAjuste = tempoPronto + 2500;
  requestAnimationFrame(() => requestAnimationFrame(() => { capa.classList.add('fim'); verFoto(); }));   // troca depois do primeiro quadro desenhado
  aoRolar(); atualizarPartes();
}).catch(e => { console.warn('Maquete 3D não carregou', e); $('#carregando-txt').textContent = 'Não foi possível carregar o 3D. As fotos e plantas seguem abaixo.'; });
window.__casa = { PARADAS, renderer, THREE, scene, ir: irParaParada, oclusao, estat, partes, PLACA, LEVE, NIVEIS, get nivel() { return nivel; }, get modo() { return modo; }, get idx() { return idx; }, camera, orbita };
