// Texturas (FLUX schnell) e objetos 3D (FLUX → TRELLIS) para a ambientação da casa.
// Uso: node scripts/gerar-assets.mjs [tex|obj|todos] [nome ...]
// Saída: blender/texturas/<nome>.png  e  blender/modelos/<nome>.png + .glb   (o que já existe é pulado)
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';

const FLAT = 'flat orthographic frontal view filling the whole frame, seamless tileable texture, even soft lighting, no shadows, no perspective, no objects, no text';
const TEX = {
  pedra:      `natural stone wall cladding, irregular flat stones in warm beige, tan and honey brown tones with thin dark mortar joints, ${FLAT}`,
  ripado:     `vertical slatted oak wood wall panel, narrow evenly spaced slats in warm honey caramel wood with thin dark gaps, ${FLAT}`,
  marmore:    `white carrara marble slab with soft gray veining, polished, ${FLAT}`,
  porcelanato:`large format beige cream travertine-like porcelain floor tiles with very thin grout lines and subtle veining, glossy, top-down, ${FLAT}`,
  piso_quarto:`white marble look porcelain floor with soft gray and gold veins, polished, top-down, ${FLAT}`,
  deck:       `warm brown teak outdoor deck boards laid side by side with thin gaps, top-down, ${FLAT}`,
  concreto:   `board-formed raw gray concrete with horizontal wood plank grain imprint, ${FLAT}`,
  boucle:     `cream beige textured bouclé linen upholstery fabric close up, ${FLAT}`,
  palha:      `woven natural rattan cane webbing with octagonal open weave pattern, close up, ${FLAT}`,
  nogueira:   `warm walnut wood veneer grain, medium brown, ${FLAT}`,
  tapete:     `cream beige shaggy wool area rug seen from directly above, subtle tonal pattern, ${FLAT}`,
  arte1:      `abstract wall art, cream and sand colored sculpted relief with a flowing wavy line, minimalist, framed in a thin gold frame, frontal view filling the frame`,
  arte2:      `abstract wall art, beige textured plaster relief with a single soft curved branch-like line, minimalist, thin gold frame, frontal view filling the frame`,
  arte3:      `abstract wall art, warm ivory and light sand tonal soft gradient waves, minimalist, thin gold frame, frontal view filling the frame`,
  reboco:     `smooth matte warm gray painted exterior wall surface, very fine subtle grain, ${FLAT}`,
  // 2026-12-18: detalhes das fotos do cliente
  pedra_branca: `wall cladding of irregular flat cream white limestone pieces with thin light joints, rustic, ${FLAT}`,
  tijolo:     `small orange red clay refractory bricks in running bond with light mortar, ${FLAT}`,
  marmore_greige: `polished greige taupe marble slab with soft thin white veins, ${FLAT}`,
  travertino: `honed light beige travertine stone slab with subtle linear pores, ${FLAT}`,
  carvalho:   `light natural oak wood veneer with straight vertical grain, warm honey tone, ${FLAT}`,
  cerca_viva: `dense trimmed hedge wall of small glossy green leaves, frontal, ${FLAT}`,
  calacatta:  `large white calacatta marble wall slab with bold soft gray veins, polished, ${FLAT}`,
  tv_tela:    `cinematic photo of a golden sunset over a calm sea with orange clouds, wide landscape, no text`,
};
const FUNDO = 'single object centered, isolated on a plain solid light gray seamless background, soft diffused studio lighting, sharp focus, product photography, photorealistic, no text, no watermark, no people.';
const OBJ = {
  sofa:     `A long straight modern four-seat sofa without chaise, low and deep, cream beige textured linen fabric, plush back cushions, three beige scatter pillows and a knitted cream throw blanket draped over the front of the seat, three-quarter front view, ${FUNDO}`,
  poltrona: `A modern curved barrel armchair upholstered in cream bouclé fabric with a thin black metal frame base, three-quarter view, ${FUNDO}`,
  mesa_centro: `A low oval coffee table carved from beige travertine stone with a thick solid oval pedestal base, a small stack of books, a gold bowl and a vase of white flowers on top, three-quarter view, ${FUNDO}`,
  cadeira:  `A modern dining chair with a white lacquered wood frame, a rectangular natural rattan cane panel in the open backrest, a thick white upholstered seat cushion and straight white legs, three-quarter view, ${FUNDO}`,
  banqueta: `A modern counter height bar stool with a white upholstered curved shell seat and backrest and four slim white metal legs with a footrest ring, three-quarter view, ${FUNDO}`,
  cama:     `A king size bed with a low upholstered beige linen headboard and a thick beige upholstered base on short dark legs, white and cream bedding, a taupe knitted throw across the foot, two cream and two terracotta cushions, no nightstands, no lamps, nothing else, three-quarter view from the foot of the bed, ${FUNDO}`,
  poltrona_vime: `A round woven rattan outdoor lounge chair with a thick white seat cushion and a white pillow, three-quarter view, ${FUNDO}`,
  carro:    `A white compact SUV car parked, glossy paint, three-quarter front view, ${FUNDO}`,
  espreguicadeira: `A wooden pool sun lounger with a white cushion, three-quarter view, ${FUNDO}`,
  planta:   `A tall indoor tropical plant in a cream ceramic planter, large green leaves, three-quarter view, ${FUNDO}`,
  guarda_roupa: `A wide wardrobe closet with glass doors lit by warm LED strips inside, light wood frame, clothes hanging and folded neatly, frontal three-quarter view, ${FUNDO}`,
  ilha:     `A kitchen island with a thick white marble top and walnut wood base, with an induction cooktop inset, frontal three-quarter view, ${FUNDO}`,
  lareira:  `A linear electric fireplace with realistic flames set in a stone clad wall panel flanked by walnut wood shelves, frontal view, ${FUNDO}`,
  vaso_sanitario: `A modern matte black one-piece toilet with a soft close lid, three-quarter view, ${FUNDO}`,
  banheira: `A freestanding oval white bathtub with a slim floor mounted matte black faucet, three-quarter view, ${FUNDO}`,
  pia: `A floating light oak wood bathroom vanity with a rectangular white vessel sink and a matte black faucet, three-quarter view, ${FUNDO}`,
  geladeira: `A tall stainless steel side by side refrigerator, frontal three-quarter view, ${FUNDO}`,
  mesa_jantar: `A rectangular eight seat dining table with a white marble top and a light oak wood base, no chairs, three-quarter view, ${FUNDO}`,
  aparador: `A console table with a travertine stone top and a slim brass metal frame with a ceramic vase and a candle on top, three-quarter view, ${FUNDO}`,
  maquina_lavar: `A front load washing machine in graphite stainless steel, three-quarter view, ${FUNDO}`,
  ombrelone: `A large white cantilever patio umbrella with a wooden pole, three-quarter view, ${FUNDO}`,
  palmeira: `A single tall areca palm tree with a slim trunk and feathery fronds, full tree visible, ${FUNDO}`,
  arbusto:  `A dense tropical shrub with large glossy green leaves and a few small red flowers, low and wide, ${FUNDO}`,
  // 2026-12-18: ambientação das fotos
  flores:   `A round clear glass vase with a lush bouquet of white hydrangea flowers, three-quarter view, ${FUNDO}`,
  luminaria: `A small brass gold mushroom dome table lamp, three-quarter view, ${FUNDO}`,
  orquidea: `A white phalaenopsis orchid plant in a small white ceramic pot, three-quarter view, ${FUNDO}`,
  espada:   `A tall sansevieria snake plant in a tall cream cylindrical ceramic planter, three-quarter view, ${FUNDO}`,
  estrelicia: `A lush clump of tropical garden plants: bird of paradise leaves and red cordyline with bright red leaves, low and wide, three-quarter view, ${FUNDO}`,
  vaso_jardim: `A large tall cream terracotta planter with a lush green tropical philodendron plant, three-quarter view, ${FUNDO}`,
};

async function lerToken() {
  if (process.env.REPLICATE_API_TOKEN) return process.env.REPLICATE_API_TOKEN;
  for (const c of ['../.env', '../../cafeteria/.env', '../../Cafeteria/.env']) {
    const t = await readFile(new URL(c, import.meta.url), 'utf8').catch(() => '');
    if (t.match(/r8_\w+/)) return t.match(/r8_\w+/)[0];
  }
}
const token = await lerToken();
if (!token) { console.error('Token do Replicate não encontrado.'); process.exit(1); }
const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Prefer: 'wait' };
const esperar = ms => new Promise(r => setTimeout(r, ms));
const existe = async u => access(u).then(() => true, () => false);

async function rodar(url, input) {
  for (;;) {
    const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(input.version ? input : { input }) });
    let d = await res.json();
    if (res.status === 429) { await esperar(((d.retry_after || 10) + 1) * 1000); continue; }
    if (!res.ok) throw new Error(`${res.status} ${JSON.stringify(d.detail || d)}`);
    while (d.status === 'starting' || d.status === 'processing') { await esperar(3000); d = await (await fetch(d.urls.get, { headers })).json(); }
    if (d.status !== 'succeeded') throw new Error(`${d.status} ${JSON.stringify(d.error || d)}`);
    return d.output;
  }
}
const baixar = async (url, arq) => { await writeFile(arq, Buffer.from(await (await fetch(url)).arrayBuffer())); };
const flux = (prompt, aspect = '1:1') => rodar('https://api.replicate.com/v1/models/black-forest-labs/flux-schnell/predictions',
  { prompt, aspect_ratio: aspect, output_format: 'png' }).then(o => [].concat(o)[0]);

const pTex = new URL('../blender/texturas/', import.meta.url), pMod = new URL('../blender/modelos/', import.meta.url);
await mkdir(pTex, { recursive: true }); await mkdir(pMod, { recursive: true });
const modo = process.argv[2] || 'todos', so = process.argv.slice(3);
const quer = n => !so.length || so.includes(n);

if (modo === 'todos' || modo === 'tex') for (const [nome, prompt] of Object.entries(TEX)) {
  const arq = new URL(`${nome}.png`, pTex);
  if (!quer(nome) || await existe(arq)) continue;
  try { console.log('textura', nome); await baixar(await flux(prompt), arq); } catch (e) { console.error('falhou', nome, e.message); }
}
if (modo === 'todos' || modo === 'obj') for (const [nome, prompt] of Object.entries(OBJ)) {
  const png = new URL(`${nome}.png`, pMod), glb = new URL(`${nome}.glb`, pMod);
  if (!quer(nome) || await existe(glb)) continue;
  try {
    console.log('objeto', nome, '- imagem');
    let img;
    if (await existe(png)) img = `data:image/png;base64,${(await readFile(png)).toString('base64')}`;
    else { const url = await flux(prompt); await baixar(url, png); img = url; }
    console.log('objeto', nome, '- TRELLIS');
    const saida = await rodar('https://api.replicate.com/v1/predictions', {
      version: 'e8f6c45206993f297372f5436b90350817bd9b4a0d52d2a76df50c1c8afa2b3c',
      input: { images: [img], generate_model: true, generate_color: false, texture_size: 2048, mesh_simplify: 0.9, ss_sampling_steps: 25, slat_sampling_steps: 25, randomize_seed: false, seed: 7 },
    });
    const url = saida.model_file || saida.glb || [].concat(saida).find(u => typeof u === 'string' && u.endsWith('.glb'));
    if (!url) throw new Error('sem GLB: ' + JSON.stringify(saida));
    await baixar(url, glb); console.log('ok', nome);
  } catch (e) { console.error('falhou', nome, e.message); }
}
console.log('fim');
