/*
 * Sobrado Ipê (v2): a página conduz o tour 3D da pasta tour/, que roda num iframe fixo atrás do conteúdo.
 *  - abertura: foto fixa do imóvel; o 3D carrega por trás, sem aparecer;
 *  - percurso: a rolagem leva a câmera de um ambiente ao outro (andando, quando é perto); arrastar olha ao redor;
 *  - "Andar pela casa": o tour vem para a frente, em tela cheia, com todos os controles dele.
 * O tour avisa a página pelo evento "tour" (progresso, pronto, erro, fecha) e é conduzido por TOUR.site (tour/tour.js).
 */
const $ = s => document.querySelector(s);
const cena = $('#cena'), topo = $('#topo'), capa = $('#capa'), fotoParada = $('#foto-parada'), quadro = $('#tour'), carregando = $('#carregando');
const percurso = $('#percurso'), corpo = $('.corpo');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ZAP = '5554984096156';
const ZAP_TEXTO = 'Olá! Vi o site do sobrado de 276 m² com 3 suítes e quero saber valores e condições.';

// ---------- Paradas do percurso: o roteiro do tour; nome, área e texto vêm de tour/tour.json ----------
const PARADAS = [
  { id: 'entrada', fotos: ['fachada'] },
  { id: 'sala', fotos: ['sala-2', 'sala-1'] },
  { id: 'cozinha', fotos: ['cozinha-1', 'cozinha-2'] },
  { id: 'jantar', fotos: ['sala-1'] },
  { id: 'varanda', fotos: ['fundos-deck', 'fundos-piscina'] },
  { id: 'corredor_t', fotos: [] },
  { id: 'dormitorio', fotos: [] },
  { id: 'lavanderia', fotos: ['lavanderia'] },
  { id: 'corredor_s', fotos: ['escada'] },
  { id: 'suite_3', fotos: ['suite'] },
  { id: 'sacada_2', fotos: [] },
  { id: 'suite_2', fotos: ['suite'] },
  { id: 'suite_1', fotos: [] },
  { id: 'closet', fotos: ['closet'] },
  { id: 'banho_s1', fotos: ['banheiro-suite'] },
  { id: 'sacada_1', fotos: [] },
];
const N = PARADAS.length;
const pad = n => String(n).padStart(2, '0');
const { ambientes } = await fetch('tour/tour.json').then(r => r.json()).catch(() => ({ ambientes: [] }));   // sem ele, a página segue com fotos e contato
for (const p of PARADAS) { const a = ambientes.find(a => a.id === p.id); Object.assign(p, { titulo: a?.nome ?? '', area: a?.area ?? '', texto: a?.texto ?? '' }); }

// ---------- O tour ----------
let tour = null, modo = 'hero', idx = 0, noTour = false, querAndar = false, descanso;   // tour: TOUR.site, quando a casa termina de carregar
function conduzir(ja) {
  clearTimeout(descanso);
  if (modo === 'parada') tour.parada(PARADAS[idx].id, ja);
  else descanso = setTimeout(() => { tour.orbita(); pausar(); }, 1000);   // com a foto já por cima, a câmera volta para fora da casa
}
function pausar() {                                              // a foto ou o conteúdo cobre a cena: não desenha
  tour?.para(!noTour && (modo === 'hero' || corpo.getBoundingClientRect().top <= 0));
}
function pronto() {
  if (tour) return;
  tour = quadro.contentWindow.TOUR.site;
  carregando.classList.add('fim');
  if (modo === 'parada') conduzir(true);
  pausar();
  setTimeout(verFoto, modo === 'parada' ? 400 : 0);              // depois do primeiro quadro
  if (querAndar) abrirTour();
}
addEventListener('tour', ({ detail: { tipo, v } }) => {
  if (tipo === 'progresso') $('#barra').style.width = Math.min(100, v * 100) + '%';
  else if (tipo === 'pronto') pronto();
  else if (tipo === 'erro') $('#carregando-txt').textContent = 'O 3D não abriu. As fotos e plantas seguem abaixo.';
  else if (tipo === 'fecha') fecharTour();
});
if (quadro.contentWindow.TOUR) pronto();                        // carregou antes desta página

function verFoto() {                                             // abertura: a foto do imóvel. No percurso, se não chegou, a foto do ambiente
  capa.classList.toggle('fim', modo === 'parada' && !!tour);
  carregando.classList.toggle('escondido', modo === 'hero' && !querAndar);   // na abertura o 3D carrega sem avisar
  const foto = PARADAS[idx].fotos[0], falta = modo === 'parada' && !tour && !!foto;
  const src = `img/fotos/${foto}.webp`;
  if (falta && fotoParada.getAttribute('src') !== src) fotoParada.src = src;
  fotoParada.classList.toggle('on', falta);
}

function abrirTour() {
  if (!tour) { querAndar = true; verFoto(); return; }            // ainda carregando: abre assim que chegar
  querAndar = false; clearTimeout(descanso);
  noTour = true; document.body.classList.add('no-tour');
  for (const e of document.body.children) e.inert = e !== quadro;
  quadro.focus(); pausar(); tour.entra();
}
function fecharTour() {
  if (!noTour) return;
  noTour = false; document.body.classList.remove('no-tour');
  for (const e of document.body.children) e.inert = e === quadro;
  tour.sai(); conduzir(); pausar();
}
document.querySelectorAll('[data-andar]').forEach(b => b.addEventListener('click', abrirTour));

// ---------- Arrastar a cena ----------
let arrastando = false, x0 = 0, y0 = 0;
cena.addEventListener('pointerdown', e => {
  if (e.button !== 0 || !tour || modo === 'hero') return;
  arrastando = true; x0 = e.clientX; y0 = e.clientY; cena.setPointerCapture(e.pointerId);
  document.body.classList.add('arrastando');
});
cena.addEventListener('pointermove', e => {
  if (!arrastando) return;
  tour.arrasta(e.clientX - x0, e.clientY - y0); x0 = e.clientX; y0 = e.clientY;
});
const soltar = () => { arrastando = false; document.body.classList.remove('arrastando'); };
cena.addEventListener('pointerup', soltar); cena.addEventListener('pointercancel', soltar);

// ---------- Rolagem → modo e parada ----------
const cartao = $('#cartao'), pontosEl = $('#pontos'), ant = $('#ant'), prox = $('#prox');
const MARCO = 0.85;                                              // altura de cada parada, em telas (.marco no css)
for (let i = 0; i < N; i++) { const d = document.createElement('div'); d.className = 'marco'; $('#marcos').append(d); }
pontosEl.innerHTML = PARADAS.map((s, i) => `<button type="button" data-i="${i}" aria-label="${pad(i + 1)}. ${s.titulo}"></button>`).join('');

function mostrarParada(i) {
  const s = PARADAS[i];
  $('#c-passo').textContent = `${pad(i + 1)} / ${pad(N)}`;
  $('#c-area').textContent = s.area; $('#c-titulo').textContent = s.titulo; $('#c-texto').textContent = s.texto;
  $('#c-fotos').innerHTML = s.fotos.map(f => `<button type="button" data-foto="${f}" aria-label="Ampliar foto: ${s.titulo}"><img src="img/fotos/${f}-p.webp" alt="${s.titulo}" loading="lazy"></button>`).join('');
  pontosEl.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === i));
  ant.disabled = i === 0; prox.disabled = i === N - 1;
}
mostrarParada(0);

function aoRolar() {
  if (noTour) return;
  const vh = innerHeight, r = percurso.getBoundingClientRect();
  document.body.classList.toggle('no-percurso', r.top < vh * 0.55 && r.bottom > vh * 0.45);
  topo.classList.toggle('solido', corpo.getBoundingClientRect().top < 60);
  const novoModo = r.top > vh * 0.55 ? 'hero' : 'parada';
  const novoIdx = Math.max(0, Math.min(N - 1, Math.floor((vh * 0.5 - r.top) / (MARCO * vh))));
  if (novoModo === modo && (modo === 'hero' || novoIdx === idx)) { if (modo === 'parada') pausar(); return; }
  modo = novoModo;
  if (modo === 'parada') { idx = novoIdx; mostrarParada(idx); }
  verFoto();
  if (tour) conduzir();
  if (modo === 'parada') pausar();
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
  if (!document.body.classList.contains('no-percurso') || noTour || e.target.closest('input,textarea')) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown' && e.altKey) irParaParada(Math.min(N - 1, idx + 1));
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' && e.altKey) irParaParada(Math.max(0, idx - 1));
});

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
verFoto();
