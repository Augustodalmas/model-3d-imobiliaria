// Otimiza o 3D para o site, depois do bake (blender/assar_uma_por_vez.sh) e do scripts/texturas-3d.py.
//  casa:     blender/export/casa.glb → img/3d/casa/<parte>.glb: a estrutura (paredes, pisos, jardim, carro) e os
//            móveis de cada cômodo em arquivos separados, com meshopt. img/3d/casa-m/: a versão do celular, com os
//            objetos acima de 10 mil triângulos simplificados (o computador fica com a malha cheia).
//            img/3d/partes.json: os nomes das partes. scripts/vistas.py mede o que cada parada mostra.
//  arvores:  blender/export/arvores3d.glb → img/3d/arvores3d.glb (+ arvores3d-m.glb), meshopt e texturas KTX2.
//  texturas: blender/preenchido/*.png (scripts/texturas-3d.py) → img/3d/tex/<nome>.ktx2 (ETC1S, qualidade 255, mipmaps).
//            Acima de 12 Mpx (4096 px) o codificador em WebAssembly não aceita: essas ficam em WebP 100.
//            img/3d/tex/texturas.json diz o formato de cada uma.
// Uso: node scripts/otimizar-3d.mjs [casa|arvores|texturas]   (sem argumento: tudo)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { getBounds } from '@gltf-transform/core';
import { cloneDocument, prune, dedup, weldPrimitive, simplifyPrimitive, reorder, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import { encodeToKTX2 } from 'ktx2-encoder';
import { ktx2 } from 'ktx2-encoder/gltf-transform';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXPORT = path.join(RAIZ, 'blender', 'export'), SITE = path.join(RAIZ, 'img', '3d');
const LIMITE_TRI = 10000;                 // celular: objeto acima disso é simplificado até perto disso
const LIMITE_KTX2 = 12582912;             // texels que o basis_encoder.wasm aceita numa imagem

await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder,
});
const decodificar = async b => {
  const { data, info } = await sharp(b).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), width: info.width, height: info.height };
};
const mb = n => (n / 1048576).toFixed(1) + ' MB';
const triangulos = malha => malha.listPrimitives().reduce((s, p) => s + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0);

// ---------- Cômodos: pelo centro de cada objeto, nas coordenadas da planta (x, y) e na altura ----------
// O que se vê de fora (jardim, deck, varandas, carro) vem junto com a estrutura: a abertura é a casa por fora.
export function parte(nome, [x, h, y]) {
  if (/^(casa_|carro|arbusto|estrelicia|palmeira|espreguicadeira|ombrelone|poltrona_vime|vaso_jardim)/.test(nome)) return 'estrutura';
  if (!(x > 2.1 && x < 11.95 && y > 13.26 && y < 30.05)) return 'estrutura';
  if (h < 3.4) {                                                           // térreo
    if (x < 6.55 && y > 18.4 && y < 25) return 'servico';                  // banheiro, lavanderia e quarto
    if (x < 3.75 && y < 17.2) return 'servico';                            // lavabo
    return 'social';                                                       // sala, estar, jantar, cozinha e hall
  }
  if (y > 28.3) return 'estrutura';                                        // varanda da frente
  if (y < 20.2 && (x > 6.5 || y < 18.4)) return 'suite01';                 // quarto, closet e banheiro
  if (x < 6.5 && y < 23.4) return 'suite02';
  if (x < 7.7) return 'suite03';
  return 'mezanino';
}

async function comprimir(doc) {
  doc.getRoot().listExtensionsUsed().filter(e => e.extensionName === 'KHR_draco_mesh_compression').forEach(e => e.dispose());
  // keepAttributes: o UV do bake não tem textura no material do glb (o site é que põe), e o prune o apagaria
  await doc.transform(dedup(), prune({ keepAttributes: true }), reorder({ encoder: MeshoptEncoder }),
    quantize({ quantizePosition: 16, quantizeTexcoord: 16, quantizeNormal: 10, quantizeColor: 16 }));   // 16 bits: ~0,6 mm na casa inteira; cor como o Blender exporta
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
}

function simplificar(doc) {
  let antes = 0, depois = 0;
  for (const malha of doc.getRoot().listMeshes()) {
    const t = triangulos(malha); antes += t;
    if (t > LIMITE_TRI) for (const p of malha.listPrimitives()) {
      weldPrimitive(p, {});                                                // junta vértices iguais antes de simplificar
      simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: LIMITE_TRI / t, error: 0.01 });
    }
    depois += triangulos(malha);
  }
  return [antes, depois];
}

async function casa() {
  const doc = await io.read(path.join(EXPORT, 'casa.glb'));
  const partes = {};
  for (const n of doc.getRoot().listNodes()) {
    if (!n.getMesh()) continue;
    const b = getBounds(n), c = b.min.map((v, i) => (v + b.max[i]) / 2);
    (partes[parte(n.getName(), c)] ||= []).push(n.getName());
  }
  const resumo = {};
  for (const celular of [false, true]) {
    const pasta = path.join(SITE, celular ? 'casa-m' : 'casa'); fs.mkdirSync(pasta, { recursive: true });
    for (const [p, nomes] of Object.entries(partes)) {
      const d = cloneDocument(doc), manter = new Set(nomes);
      for (const n of d.getRoot().listNodes()) if (n.getMesh() && !manter.has(n.getName())) n.dispose();
      await d.transform(prune({ keepAttributes: true }));
      let tri = d.getRoot().listMeshes().reduce((s, m) => s + triangulos(m), 0);
      if (celular) tri = simplificar(d)[1];
      await comprimir(d);
      const arq = path.join(pasta, `${p}.glb`);
      await io.write(arq, d);
      (resumo[p] ||= {})[celular ? 'celular' : 'computador'] = `${Math.round(tri).toLocaleString('pt-BR')} tri, ${mb(fs.statSync(arq).size)}`;
    }
  }
  fs.writeFileSync(path.join(SITE, 'partes.json'), JSON.stringify(Object.keys(partes)));   // depois: scripts/vistas.py
  console.table(resumo);
}

async function arvores() {
  const original = await io.read(path.join(EXPORT, 'arvores3d.glb'));
  await original.transform(ktx2({ isUASTC: false, qualityLevel: 255, compressionLevel: 4, generateMipmap: true,
    isSetKTX2SRGBTransferFunc: true, isPerceptual: true, imageDecoder: decodificar }));
  for (const celular of [false, true]) {
    const doc = cloneDocument(original);
    let tri = doc.getRoot().listMeshes().reduce((s, m) => s + triangulos(m), 0);
    if (celular) tri = simplificar(doc)[1];
    await comprimir(doc);
    const arq = path.join(SITE, celular ? 'arvores3d-m.glb' : 'arvores3d.glb');
    await io.write(arq, doc);
    console.log(path.basename(arq), Math.round(tri).toLocaleString('pt-BR'), 'tri', mb(fs.statSync(arq).size));
  }
}

async function texturas(origem) {
  const destino = path.join(SITE, 'tex'); fs.mkdirSync(destino, { recursive: true });
  const formatos = {}; let total = 0;
  for (const arq of fs.readdirSync(origem).filter(a => a.endsWith('.png')).sort()) {
    const nome = arq.slice(0, -4), png = fs.readFileSync(path.join(origem, arq));
    const { width: w, height: h } = await sharp(png).metadata();
    let saida;
    if (w * h <= LIMITE_KTX2) {
      const k = await encodeToKTX2(png, { isUASTC: false, qualityLevel: 255, compressionLevel: 4, generateMipmap: true,
        isSetKTX2SRGBTransferFunc: true, isPerceptual: true, imageDecoder: decodificar });
      saida = path.join(destino, `${nome}.ktx2`); fs.writeFileSync(saida, k); formatos[nome] = 'ktx2';
    } else {
      saida = path.join(destino, `${nome}.webp`); await sharp(png).webp({ quality: 100, effort: 6 }).toFile(saida); formatos[nome] = 'webp';
    }
    total += fs.statSync(saida).size;
    console.log(`${nome}: ${w}px ${formatos[nome]}`);
  }
  fs.writeFileSync(path.join(destino, 'texturas.json'), JSON.stringify(formatos));
  console.log('texturas:', mb(total));
}

const [modo = 'tudo'] = process.argv.slice(2);
if (modo === 'texturas' || modo === 'tudo') await texturas(path.join(RAIZ, 'blender', 'preenchido'));
if (modo === 'casa' || modo === 'tudo') await casa();
if (modo === 'arvores' || modo === 'tudo') await arvores();
