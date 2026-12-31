// Navegar até o lote: segue o GPS do cliente sobre a rota traçada em rota.js
// Para testar parado no computador: lotes.html?simular=1
const nav = { ligado: false, relogio: null, seta: null, anterior: 0, fora: 0, recalculo: 0 };
const simulando = new URLSearchParams(location.search).has('simular');
const $n = s => document.querySelector(s);
const aviso = (grande, pequeno = '') => { $n('#navPasso').textContent = grande; $n('#navResta').textContent = pequeno; };

// ponto da rota mais perto de p: distância até ela e quantos metros já foram andados
function naRota(p) {
  const k = Math.cos(p.lat * Math.PI / 180) * 111195;
  let melhor = { fora: Infinity, andado: 0 }, soma = 0;
  for (let i = 1; i < rota.caminho.length; i++) {
    const a = rota.caminho[i - 1], b = rota.caminho[i];
    const ax = (a.lng - p.lng) * k, ay = (a.lat - p.lat) * 111195, dx = (b.lng - a.lng) * k, dy = (b.lat - a.lat) * 111195;
    const comp = Math.hypot(dx, dy), t = comp ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / comp ** 2)) : 0;
    const fora = Math.hypot(ax + t * dx, ay + t * dy);
    if (fora < melhor.fora) melhor = { fora, andado: soma + t * comp };
    soma += comp;
  }
  return { ...melhor, total: soma };
}
function pontoEm(m) {
  for (let i = 1; i < rota.caminho.length; i++) {
    const a = rota.caminho[i - 1], b = rota.caminho[i], c = metros(a, b);
    if (m <= c) { const t = c ? m / c : 0; return { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t }; }
    m -= c;
  }
  return rota.caminho.at(-1);
}
const rumo = (a, b) => Math.atan2((b.lng - a.lng) * Math.cos(a.lat * Math.PI / 180), b.lat - a.lat) * 180 / Math.PI;

// parado ou devagar, o carro segue o celular; andando rápido, segue o caminho
const direcao = graus => nav.rapido || bussola.graus === null ? graus : bussola.graus;
bussola.ouvintes.push(h => {
  if (!nav.ligado || !nav.seta || nav.rapido) return;
  if (plano) return nav.seta.setIcon(icone(h));
  andarCarro(nav.alvo, h, 200);
  mapa.heading = h;
});
const icone = graus => ({ path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW, scale: 7, rotation: graus, fillColor: '#1a73e8', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2 });

// carros da pasta modelos. "frente" corrige o lado do modelo: se andar de ré, troque 0 por 180 (ou o contrário)
const CARROS = {
  hilux: { arquivo: 'modelos/TOYOTA HILUX.glb', frente: 0 },
  fox: { arquivo: 'modelos/VW FOX.glb', frente: 180 },
};
let carro = 'hilux';
try { const salvo = localStorage.getItem('carro'); if (CARROS[salvo]) carro = salvo; } catch {}
const virar = graus => ({ heading: (graus + CARROS[carro].frente + 720) % 360, tilt: 270, roll: 0 });

// desliza o carro da posição atual até a nova, virando pelo lado mais curto
function andarCarro(p, graus, duracao = 1000) {
  const de = { ...nav.carro }, giro = ((graus - de.graus + 540) % 360) - 180, inicio = performance.now();
  cancelAnimationFrame(nav.quadro);
  const passo = agora => {
    if (!nav.seta) return;
    const t = Math.max(0, Math.min(1, (agora - inicio) / duracao));
    nav.carro = { lat: de.lat + (p.lat - de.lat) * t, lng: de.lng + (p.lng - de.lng) * t, graus: de.graus + giro * t };
    nav.seta.position = { lat: nav.carro.lat, lng: nav.carro.lng, altitude: 0 };
    nav.seta.orientation = virar(nav.carro.graus);
    if (t < 1) nav.quadro = requestAnimationFrame(passo);
  };
  nav.quadro = requestAnimationFrame(passo);
}

async function moverSeta(p, graus) {
  nav.alvo = p;
  graus = direcao(graus);
  if (plano) {
    const { Marker } = await google.maps.importLibrary('marker');
    if (!nav.ligado) return;
    nav.seta ||= new Marker({ map: mapa, zIndex: 20 });
    nav.seta.setPosition(p);
    nav.seta.setIcon(icone(graus));
    mapa.setCenter(p); mapa.setZoom(19);
    return;
  }
  const { Model3DElement } = await google.maps.importLibrary('maps3d');
  if (!nav.ligado) return;
  if (!nav.seta) {
    nav.seta = new Model3DElement({ src: encodeURI(CARROS[carro].arquivo), altitudeMode: 'CLAMP_TO_GROUND', scale: 2.5, position: { ...p, altitude: 0 }, orientation: virar(graus) });
    mapa.append(nav.seta);
    nav.carro = { ...p, graus };
  }
  andarCarro(p, graus);
  // sem a altitude do terreno a câmera olha de cima, para a seta não sair da tela
  mapa.flyCameraTo({ endCamera: { center: { ...p, altitude: solo ?? 0 }, range: solo === null ? 250 : 75, tilt: solo === null ? 0 : 65, heading: (graus + 360) % 360 }, durationMillis: 900 });
}

function posicao(p) {
  if (!nav.ligado) return;
  nav.ultima = p;
  // sem rota ainda (ou serviço fora do ar), o carro já aparece e anda
  if (!nav.pronta) { moverSeta(p, rumo(p, atual.centro)); return primeiraRota(p); }
  const r = naRota(p), fim = atual.centro, resto = metros(rota.caminho.at(-1), fim);
  // fora da rota: traça outra a partir da seta (no máximo uma a cada 8 s, sem perder a última leitura)
  const limite = Math.max(40, Math.min(nav.precisao, 100));
  clearTimeout(nav.espera);
  if (r.fora > limite && metros(p, fim) > resto + 30) {
    const falta = 8000 - (Date.now() - nav.recalculo);
    if (falta <= 0) { nav.pronta = false; nav.recalculo = 0; moverSeta(p, nav.anterior); return primeiraRota(p); }
    nav.espera = setTimeout(() => posicao(nav.ultima), falta);
  }
  // só gruda o carro na linha quando está bem perto dela; senão mostra a posição real
  const noCaminho = r.fora <= limite, ponto = r.fora <= Math.max(8, Math.min(nav.precisao, 20)) ? pontoEm(r.andado) : p;
  const frente = noCaminho && r.total - r.andado > 3 ? pontoEm(r.andado + 25) : fim;
  nav.anterior = rumo(ponto, frente);
  moverSeta(ponto, nav.anterior);
  const falta = noCaminho ? r.total - r.andado + resto : metros(p, fim);
  if (metros(p, fim) < 20) return aviso('Você chegou ao lote');
  const prox = (rota.passos || []).map(s => ({ s, m: naRota({ lng: s.maneuver.location[0], lat: s.maneuver.location[1] }).andado }))
    .find(o => o.m > r.andado + 8 && /left|right|uturn/.test(o.s.maneuver.modifier || ''));
  let frase = 'Siga em frente até o lote';
  if (prox) {
    const lado = prox.s.maneuver.modifier;
    frase = `Em ${distancia(prox.m - r.andado)}, ${lado.includes('left') ? 'vire à esquerda' : lado.includes('right') ? 'vire à direita' : 'faça o retorno'}` + (prox.s.name ? ` na ${prox.s.name}` : '');
  }
  aviso(noCaminho ? frase : 'Siga até a linha azul', `Faltam ${distancia(falta)}` + (nav.precisao > 50 ? `. Localização imprecisa (cerca de ${distancia(nav.precisao)})` : ''));
}

// a navegação sempre traça a própria rota, de onde o cliente está até o lote
async function primeiraRota(p) {
  if (nav.calculando || Date.now() - nav.recalculo < 8000) return;
  Object.assign(nav, { calculando: true, recalculo: Date.now(), ultima: p });
  Object.assign(rota, { origem: p, pontos: [], caminho: [], modo: null });
  aviso('Traçando a rota até o lote…');
  await tracarRota();
  nav.calculando = false;
  nav.pronta = rota.caminho.length > 1;
  if (nav.pronta) posicao(nav.ultima);
  else aviso('Não consegui traçar a rota.', 'Saia da navegação e tente de novo.');
}

async function ligar() {
  if (!mapa || !atual) return;
  ligarBussola();
  Object.assign(nav, { rapido: false, precisao: 10, ligado: true, pronta: false, calculando: false, fora: 0, recalculo: 0 });
  document.body.classList.add('navegando');
  $n('#navTrocar').hidden = plano;
  $n('#navegar').hidden = true; $n('#navPainel').hidden = false;
  aviso('Procurando sua localização…');
  navigator.wakeLock?.request('screen').then(t => nav.tela = t).catch(() => {});
  if (simulando) {
    // começa a uns 600 m do lote e percorre a rota sozinha
    await primeiraRota({ lat: atual.centro.lat + 0.0055, lng: atual.centro.lng });
    let m = 0;
    if (nav.ligado && nav.pronta) nav.relogio = setInterval(() => { const total = naRota(rota.caminho[0]).total; posicao(m < total ? pontoEm(m) : atual.centro); m += 25; }, 1000);
    return;
  }
  if (!navigator.geolocation) return aviso('Este aparelho não informa a localização.');
  const inicio = Date.now();
  nav.relogio = navigator.geolocation.watchPosition(g => {
    const p = { lat: g.coords.latitude, lng: g.coords.longitude };
    nav.precisao = g.coords.accuracy;
    nav.rapido = g.coords.speed > 2.5; // acima de 9 km/h
    // a primeira leitura costuma ser grosseira: espera o GPS firmar por até 8 s
    clearTimeout(nav.firmar);
    if (!nav.pronta && !nav.calculando && nav.precisao > 50 && Date.now() - inicio < 8000) {
      nav.ultima = p; aviso('Melhorando o sinal do GPS…');
      nav.firmar = setTimeout(() => posicao(nav.ultima), 8000 - (Date.now() - inicio));
      return;
    }
    posicao(p);
  },
    e => aviso(e.code === 1 ? 'Permita o acesso à localização para navegar.' : 'Sem sinal de localização.'),
    { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
}

function desligar() {
  nav.ligado = false;
  clearTimeout(nav.espera); clearTimeout(nav.firmar); cancelAnimationFrame(nav.quadro);
  if (simulando) clearInterval(nav.relogio); else navigator.geolocation?.clearWatch(nav.relogio);
  if (nav.seta) { if (plano) nav.seta.setMap(null); else nav.seta.remove(); nav.seta = null; }
  nav.tela?.release(); nav.tela = null;
  document.body.classList.remove('navegando');
  $n('#navPainel').hidden = true; $n('#navegar').hidden = !atual;
}
// a vista de cima usa uma seta, então só o 3D pergunta qual carro
function abrirGaragem() {
  for (const b of document.querySelectorAll('[data-carro]')) b.setAttribute('aria-pressed', b.dataset.carro === carro);
  $n('#garagem').showModal();
  $n(`[data-carro="${carro}"]`).focus();
}
function escolherCarro(nome) {
  carro = nome;
  try { localStorage.setItem('carro', nome); } catch {}
  $n('#garagem').close();
  if (!nav.ligado) return ligar();
  if (nav.seta) { nav.seta.src = encodeURI(CARROS[carro].arquivo); nav.seta.orientation = virar(nav.carro.graus); }
}
for (const b of document.querySelectorAll('[data-carro]')) b.onclick = () => escolherCarro(b.dataset.carro);
$n('#garagemFechar').onclick = () => $n('#garagem').close();
$n('#navTrocar').onclick = abrirGaragem;
$n('#navegar').onclick = () => { if (!mapa || !atual) return; if (plano) ligar(); else abrirGaragem(); };
$n('#navSair').onclick = desligar;
