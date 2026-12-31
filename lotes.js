const SIT = { disponivel: ['Disponível', '#2cf58a'], reservado: ['Reservado', '#ffd23f'], vendido: ['Vendido', '#ff5a5f'], '': ['Consultar', '#ffffff'] };
const id = (new URLSearchParams(location.search).get('l') || 'VIVENDAS2').replace(/[^\w-]/g, '');
const $ = s => document.querySelector(s);
const plano = new URLSearchParams(location.search).get('vista') === '2d';
let solo = null; // altitude do terreno em metros
// algarismos em traços, numa grade de 1 x 2
const TRACOS = ['00 10 12 02 00', '.2,1.6 .6,2 .6,0', '02 12 11 01 00 10', '02 12 10 00|01 11', '02 01 11|12 10', '12 02 01 11 10 00', '12 02 00 10 11 01', '02 12 .3,0', '00 10 12 02 00|01 11', '11 01 02 12 10 00'];
let lotes = [], status = {}, atual = null, mapa = null, dono = false;

// UTM (SIRGAS2000, elipsoide GRS80) para latitude/longitude
function paraGeo([x, y], mc, sul) {
  const a = 6378137, f = 1 / 298.257222101, k = 0.9996, e2 = f * (2 - f), ep = e2 / (1 - e2);
  const M = (y - (sul ? 1e7 : 0)) / k;
  const mu = M / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256));
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const p = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + 151 * e1 ** 3 / 96 * Math.sin(6 * mu);
  const s = Math.sin(p), c = Math.cos(p), t = Math.tan(p) ** 2, C = ep * c * c;
  const N = a / Math.sqrt(1 - e2 * s * s), R = a * (1 - e2) / (1 - e2 * s * s) ** 1.5, D = (x - 500000) / (N * k);
  const lat = p - N * Math.tan(p) / R * (D * D / 2 - (5 + 3 * t + 10 * C - 4 * C * C - 9 * ep) * D ** 4 / 24 + (61 + 90 * t + 298 * C + 45 * t * t - 252 * ep - 3 * C * C) * D ** 6 / 720);
  const lon = (D - (1 + 2 * t + C) * D ** 3 / 6 + (5 - 2 * C + 28 * t - 3 * C * C + 8 * ep + 24 * t * t) * D ** 5 / 120) / c;
  return { lat: lat * 180 / Math.PI, lng: mc + lon * 180 / Math.PI };
}
const media = pts => ({ lat: pts.reduce((s, p) => s + p.lat, 0) / pts.length, lng: pts.reduce((s, p) => s + p.lng, 0) / pts.length });
const num = v => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const sit = l => SIT[status[l.chave]] ? status[l.chave] : '';
const nomeQ = q => q === 'SEM QUADRA' ? 'Sem quadra' : 'Quadra ' + q;
const el = (tag, texto, pai) => { const e = document.createElement(tag); e.textContent = texto; pai.append(e); return e; };

function pintar() {
  mostrarMedidas();
  const filtro = $('#filtro').value;
  for (const l of lotes) {
    if (!l.forma) continue;
    const cor = SIT[sit(l)][1], sel = l === atual, apagado = filtro && sit(l) !== filtro.replace('consultar', '');
    if (!plano) {
      l.forma.fillColor = sel ? '#00b7ff26' : cor + (apagado ? '00' : '55');
      l.forma.strokeColor = sel ? '#00b7ff' : cor;
      l.forma.strokeWidth = sel ? 5 : 2;
    } else l.forma.setOptions({ fillColor: sel ? '#00b7ff' : cor, fillOpacity: sel ? 0.15 : apagado ? 0 : 0.3, strokeColor: sel ? '#00b7ff' : cor, strokeWeight: sel ? 5 : 2 });
  }
  const n = k => lotes.filter(l => sit(l) === k).length;
  $('#resumo').textContent = `${lotes.length} lotes: ${n('disponivel')} disponíveis, ${n('reservado')} reservados, ${n('vendido')} vendidos, ${n('')} a consultar.`;
  ficha();
}

function ficha() {
  if (!atual) return;
  const d = $('#ficha'), l = atual; d.replaceChildren();
  el('h2', `${nomeQ(l.quadra)}, lote ${l.numero}`, d);
  const s = el('span', SIT[sit(l)][0], d); s.className = 'st'; s.style.background = SIT[sit(l)][1];
  const dl = el('dl', '', d);
  el('dt', 'Área', dl); el('dd', num(l.area_m2) + ' m²', dl);
  el('dt', 'Perímetro', dl); el('dd', num(l.perimetro_m) + ' m', dl);
  el('dt', 'Medidas dos lados', dl); el('dd', l.lados.map(num).join(' m, ') + ' m', dl);
  el('dt', 'Confrontantes', dl);
  const ul = el('ul', '', el('dd', '', dl));
  String(l.confrontantes || 'Não informado').split(',').forEach(c => el('li', c.trim(), ul));
  const link = el('a', 'Tenho interesse neste lote', el('p', '', d)); link.href = 'index.html#contato';
  if (!dono) return;
  for (const [k, [nome]] of Object.entries(SIT)) el('button', 'Marcar como ' + nome, d).onclick = () => salvar([l], k);
  el('button', 'Marcar a quadra sem situação como disponível', d).onclick = () => salvar(lotes.filter(o => o.quadra === l.quadra && !sit(o)), 'disponivel');
}

function salvar(alvos, valor) {
  const novo = Object.fromEntries(alvos.map(l => [l.chave, valor]));
  firebase.firestore().doc('loteamentos/' + id).set({ status: novo }, { merge: true })
    .catch(e => alert('Não foi possível salvar: ' + e.message));
}

function escolher(l, voar = true) {
  atual = l;
  rotaMudouLote();
  $('#quadra').value = l.quadra; listarLotes(); $('#lote').value = l.chave;
  pintar();
  if (!voar || !mapa) return;
  if (plano) { mapa.panTo(l.centro); mapa.setZoom(20); }
  // sem a altitude do terreno, olha de cima para não errar o lote
  else mapa.flyCameraTo({ endCamera: { center: { ...l.centro, altitude: solo ?? 0 }, range: solo === null ? 350 : 120, tilt: solo === null ? 0 : 50, heading: mapa.heading || 0 }, durationMillis: 1200 });
}

function listarLotes() {
  const q = $('#quadra').value, sel = $('#lote');
  sel.replaceChildren(new Option('Escolha', ''), ...lotes.filter(l => l.quadra === q).sort((a, b) => a.numero - b.numero).map(l => new Option('Lote ' + l.numero, l.chave)));
}

// letras e símbolos em traços (grade de 1 x 2); os algarismos estão em TRACOS
const LETRAS = {
  A: '00 02 12 10|01 11', B: '00 02 12 11 01|11 10 00', C: '12 02 00 10', D: '00 02 .7,2 11 .7,0 00', E: '12 02 00 10|01 11',
  F: '12 02 00|01 11', G: '12 02 00 10 11 .5,1', H: '00 02|10 12|01 11', I: '.5,0 .5,2', J: '12 10 00 01', K: '00 02|12 01 10',
  L: '02 00 10', M: '00 02 .5,1 12 10', N: '00 02 10 12', O: '00 02 12 10 00', P: '00 02 12 11 01', Q: '00 02 12 10 00|.5,.7 1.2,-.2',
  R: '00 02 12 11 01 10', S: '12 02 01 11 10 00', T: '02 12|.5,2 .5,0', U: '02 00 10 12', V: '02 .5,0 12', W: '02 00 .5,1 10 12',
  X: '00 12|02 10', Y: '02 .5,1 12|.5,1 .5,0', Z: '02 12 00 10', ',': '.3,.2 .1,-.3', m: '00 01 11 10|.5,1 .5,0', '²': '.1,2 .7,2 .7,1.6 .1,1.2 .7,1.2',
};

// escreve no chão: centro em UTM, ângulo e meia altura "u" em metros
function escrever(texto, [cx, cy], ang, u, l) {
  const cos = Math.cos(ang), sen = Math.sin(ang), passo = c => c === ',' ? 0.9 : 1.5;
  let ini = -([...texto].reduce((t, c) => t + passo(c), 0) - 0.5) / 2;
  return [...texto].flatMap(c => {
    const x0 = ini; ini += passo(c);
    const forma = TRACOS[c] ?? LETRAS[c];
    return !forma ? [] : forma.split('|').map(traco => traco.split(' ').map(p => {
      const [a, b] = p.includes(',') ? p.split(',').map(Number) : [...p].map(Number);
      const x = (x0 + a) * u, y = (b - 1) * u;
      return paraGeo([cx + x * cos - y * sen, cy + x * sen + y * cos], l.meridiano_central, l.sul);
    }));
  });
}
const deitar = a => a > Math.PI / 2 ? a - Math.PI : a <= -Math.PI / 2 ? a + Math.PI : a;

function geometria(l) {
  const v = l.utm.slice(1), [ox, oy] = v[0];
  let area = 0, cx = 0, cy = 0, menor = Infinity;
  const lados = v.map(([x, y], i) => {
    const [x2, y2] = v[(i + 1) % v.length];
    const k = (x - ox) * (y2 - oy) - (x2 - ox) * (y - oy);
    area += k; cx += (x + x2 - 2 * ox) * k; cy += (y + y2 - 2 * oy) * k;
    const comp = Math.hypot(x2 - x, y2 - y);
    if (comp > 4) menor = Math.min(menor, comp);
    return { comp, meio: [(x + x2) / 2, (y + y2) / 2], ang: Math.atan2(y2 - y, x2 - x) };
  });
  const c = [ox + cx / (3 * area), oy + cy / (3 * area)];
  const maior = lados.reduce((m, o) => o.comp > m.comp ? o : m);
  return { c, lados, ang: deitar(maior.ang), sinal: Math.sign(area), menor: Number.isFinite(menor) ? menor : 10 };
}

function numeroNoChao(l) {
  const g = geometria(l);
  const p = [g.c[0] - Math.cos(g.ang) * 4, g.c[1] - Math.sin(g.ang) * 4];
  return escrever(String(l.numero), p, g.ang, Math.min(1.2, g.menor * 0.12), l);
}

// área ao lado do número e medidas dos lados; divisa comum é escrita uma vez só
function medidas(alvos) {
  const feitas = new Set(), duas = v => Number(v).toFixed(2).replace('.', ',');
  return alvos.flatMap(l => {
    const g = geometria(l);
    const p = [g.c[0] + Math.cos(g.ang) * 2.5, g.c[1] + Math.sin(g.ang) * 2.5];
    const textos = escrever(duas(l.area_m2) + 'm²', p, g.ang, 0.55, l);
    for (const o of g.lados) {
      const chave = o.meio.map(v => Math.round(v)).join();
      if (o.comp < 3 || feitas.has(chave)) continue;
      feitas.add(chave);
      const dentro = [o.meio[0] - Math.sin(o.ang) * g.sinal, o.meio[1] + Math.cos(o.ang) * g.sinal];
      textos.push(...escrever(duas(o.comp), dentro, deitar(o.ang), 0.45, l));
    }
    return textos;
  });
}

// sem a caixa marcada, mostra só o lote escolhido; marcada, mostra todos (aos poucos)
let mostrarMedidas = () => {};
function ligarMedidas(criar) {
  const caixa = $('#medidas');
  let itens = [], quadro, mostrado;
  mostrarMedidas = () => {
    const alvo = caixa.checked ? 'todos' : atual;
    if (alvo === mostrado) return;
    mostrado = alvo;
    cancelAnimationFrame(quadro);
    itens.forEach(x => x.remover()); itens = [];
    if (!alvo) return;
    const tracos = medidas(caixa.checked ? lotes : [atual]);
    let i = 0;
    const parte = () => {
      for (const fim = i + 300; i < fim && i < tracos.length; i++) itens.push(criar(tracos[i]));
      if (i < tracos.length) quadro = requestAnimationFrame(parte);
    };
    parte();
  };
  caixa.onchange = mostrarMedidas;
  mostrarMedidas();
}

// nome de cada quadra com traços de largura real (1,6 m), como polígonos
function nomesDasQuadras() {
  const grupos = {};
  for (const l of lotes) if (l.quadra !== 'SEM QUADRA') (grupos[l.quadra] ||= []).push(l);
  return Object.entries(grupos).flatMap(([q, ls]) => {
    // eixo principal da quadra, a partir de todos os vértices dos seus lotes
    const v = ls.flatMap(l => l.utm.slice(1)), m = [0, 1].map(i => v.reduce((t, p) => t + p[i], 0) / v.length);
    let xx = 0, yy = 0, xy = 0;
    for (const [x, y] of v) { xx += (x - m[0]) ** 2; yy += (y - m[1]) ** 2; xy += (x - m[0]) * (y - m[1]); }
    const ang = deitar(Math.atan2(2 * xy, xx - yy) / 2), cos = Math.cos(ang), sen = Math.sin(ang);
    const meio = valores => (Math.min(...valores) + Math.max(...valores)) / 2;
    const a1 = v.map(([x, y]) => x * cos + y * sen), a2 = v.map(([x, y]) => y * cos - x * sen);
    const c1 = meio(a1), c2 = meio(a2), c = [c1 * cos - c2 * sen, c1 * sen + c2 * cos];
    const u = Math.min(6, (Math.max(...a2) - Math.min(...a2)) * 0.15);
    // as coordenadas saem em UTM para engrossar cada trecho antes de converter
    return escrever('Q' + String(q).toUpperCase(), c, ang, u, ls[0]).flatMap(traco => traco.slice(1).map((p, i) => {
      const a = traco[i], k = Math.cos(a.lat * Math.PI / 180);
      const dx = (p.lng - a.lng) * k, dy = p.lat - a.lat, n = Math.hypot(dx, dy) || 1, m = 0.8 / 111000;
      const ox = -dy / n * m / k, oy = dx / n * m;
      return [[a, 1], [p, 1], [p, -1], [a, -1]].map(([o, t]) => ({ lat: o.lat + oy * t, lng: o.lng + ox * t }));
    }));
  });
}

// altitude do terreno (precisa da Elevation API ativada na chave)
async function lerSolo(ponto) {
  try {
    const { ElevationService } = await google.maps.importLibrary('elevation');
    const r = await new ElevationService().getElevationForLocations({ locations: [ponto] });
    return r.results[0].elevation;
  } catch (e) { console.warn('Sem altitude do terreno:', e.message); return null; }
}

async function iniciarMapa3D() {
  const { Map3DElement, Polygon3DInteractiveElement, Polyline3DElement } = await google.maps.importLibrary('maps3d');
  const meio = media(lotes.map(l => l.centro));
  solo = await lerSolo(meio);
  mapa = new Map3DElement({ center: { ...meio, altitude: solo ?? 0 }, range: 900, tilt: 60, mode: 'SATELLITE', gestureHandling: 'GREEDY' });
  for (const l of lotes) {
    l.forma = new Polygon3DInteractiveElement({ altitudeMode: 'CLAMP_TO_GROUND', zIndex: 0 });
    l.forma.path = l.pontos;
    l.forma.addEventListener('gmp-click', e => { if (cliqueRota(e.position)) return; if (e.position?.altitude) solo = e.position.altitude; escolher(l); });
    mapa.append(l.forma);
    for (const traco of numeroNoChao(l)) {
      const linha = new Polyline3DElement({ altitudeMode: 'CLAMP_TO_GROUND', strokeColor: '#ff1f2d', strokeWidth: 4, zIndex: 10 });
      linha.path = traco;
      mapa.append(linha);
    }
  }
  for (const quad of nomesDasQuadras()) {
    const p = new Polygon3DInteractiveElement({ altitudeMode: 'CLAMP_TO_GROUND', fillColor: '#2348e066', strokeColor: '#00000000', strokeWidth: 0 });
    p.path = quad;
    // o nome não pode impedir o clique: escolhe o lote que está por baixo
    p.addEventListener('gmp-click', e => {
      if (cliqueRota(e.position)) return;
      const d = l => Math.hypot(l.centro.lat - e.position.lat, l.centro.lng - e.position.lng);
      if (e.position) escolher(lotes.reduce((m, l) => d(l) < d(m) ? l : m));
    });
    mapa.append(p);
  }
  ligarMedidas(traco => {
    const linha = new Polyline3DElement({ altitudeMode: 'CLAMP_TO_GROUND', strokeColor: '#ffef5a', strokeWidth: 2, zIndex: 10 });
    linha.path = traco; mapa.append(linha);
    return { remover: () => linha.remove() };
  });
  mapa.addEventListener('gmp-click', e => cliqueRota(e.position));
  $('#mapa').replaceChildren(mapa);
  pintar();
}

async function iniciarMapa() {
  const { Map, Polygon, Polyline } = await google.maps.importLibrary('maps');
  const area = $('#mapa');
  area.replaceChildren();
  const caixa = el('div', '', area); caixa.style.height = '100%';
  mapa = new Map(caixa, { center: media(lotes.map(l => l.centro)), zoom: 17, mapTypeId: 'satellite' });
  mapa.addListener('click', e => cliqueRota(e.latLng));
  for (const l of lotes) {
    l.forma = new Polygon({ paths: l.pontos, map: mapa });
    l.forma.addListener('click', e => { if (!cliqueRota(e.latLng)) escolher(l); });
    for (const traco of numeroNoChao(l)) new Polyline({ path: traco, map: mapa, clickable: false, strokeColor: '#ff1f2d', strokeWeight: 2.5, zIndex: 4 });
  }
  for (const quad of nomesDasQuadras()) new Polygon({ paths: quad, map: mapa, clickable: false, fillColor: '#2348e0', fillOpacity: 0.4, strokeWeight: 0, zIndex: 1 });
  ligarMedidas(traco => {
    const linha = new Polyline({ path: traco, map: mapa, clickable: false, strokeColor: '#ffef5a', strokeWeight: 1.2, zIndex: 3 });
    return { remover: () => linha.setMap(null) };
  });
  pintar();
}

const avisoMapa = t => { $('#mapa').replaceChildren(); el('p', t, $('#mapa')); };

async function iniciar() {
  const r = await fetch(`loteamentos/${id}.ayb`);
  if (!r.ok) throw new Error('loteamento não encontrado');
  const geo = await r.json();
  lotes = geo.features.filter(f => f.geometry.type === 'Polygon').map(f => {
    const p = f.properties, anel = f.geometry.coordinates[0];
    const sul = /S$/.test(p.fuso) && anel[0][1] > 1e6;
    const pontos = anel.map(c => paraGeo(c, p.meridiano_central, sul));
    const lados = anel.slice(1).map((c, i) => Math.hypot(c[0] - anel[i][0], c[1] - anel[i][1]));
    return { ...p, chave: `${p.quadra}-${p.numero}`, pontos, utm: anel, sul, centro: media(pontos.slice(1)), lados };
  });
  $('#titulo').textContent = id + ' no mapa';
  const quadras = [...new Set(lotes.map(l => l.quadra))].sort();
  $('#quadra').replaceChildren(new Option('Escolha', ''), ...quadras.map(q => new Option(nomeQ(q), q)));
  for (const [k, [nome]] of Object.entries(SIT)) $('#filtro').add(new Option(nome, k || 'consultar'));
  const troca = $('#vista'), outra = new URL(location.href);
  outra.searchParams.set('vista', plano ? '3d' : '2d');
  troca.textContent = plano ? 'Ver em 3D' : 'Ver de cima';
  troca.href = outra;
  $('#quadra').onchange = listarLotes;
  $('#lote').onchange = e => { const l = lotes.find(o => o.chave === e.target.value); if (l) escolher(l); };
  $('#filtro').onchange = pintar;
  pintar();

  firebase.initializeApp(FIREBASE_CONFIG);
  firebase.firestore().doc('loteamentos/' + id).onSnapshot(s => { status = s.data()?.status || {}; pintar(); }, console.error);
  firebase.auth().onAuthStateChanged(u => { dono = !!u && u.email === ADMIN_EMAIL; $('#entrar').hidden = dono; ficha(); });
  $('#entrar').onclick = () => firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider()).catch(console.error);

  if (!GOOGLE_MAPS_KEY) return avisoMapa('O mapa ainda não foi configurado. As informações dos lotes estão disponíveis nas listas.');
  window.gm_authFailure = () => avisoMapa('A chave do Google Maps foi recusada.');
  window.mapaPronto = () => (plano ? iniciarMapa() : iniciarMapa3D()).catch(e => avisoMapa('Não foi possível abrir o mapa: ' + e.message));
  const s = document.createElement('script');
  s.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_KEY}&v=weekly&loading=async&callback=mapaPronto`;
  s.onerror = () => avisoMapa('Não foi possível carregar o Google Maps.');
  document.head.append(s);
}
iniciar().catch(e => avisoMapa('Não foi possível carregar os lotes: ' + e.message));
