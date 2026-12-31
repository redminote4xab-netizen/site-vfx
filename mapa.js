// Modo navegar: mapa de ruas com posição real, busca, alfinete, rota e navegação
const $ = s => document.querySelector(s);
const metros = (a, b) => Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos(a.lat * Math.PI / 180)) * 111195;
const distancia = m => m < 1000 ? Math.round(m) + ' m' : (m / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' km';
let mapa, eu, boneco, circulo, linha, alfinete, destino, rota, navegando = false, seguir = true, precisao = 0, pedido = 0, ultimoCalculo = 0, voz = true, falado = '', tela;

const avisar = (grande, pequeno = '') => { $('#aviso').textContent = grande; $('#detalhe').textContent = pequeno; };
function falar(t) {
  if (!voz || t === falado || !window.speechSynthesis) return;
  falado = t; speechSynthesis.cancel();
  const f = new SpeechSynthesisUtterance(t); f.lang = 'pt-BR'; speechSynthesis.speak(f);
}
function botoes() {
  $('#rotaBtn').hidden = !destino || !!rota;
  $('#iniciar').hidden = !rota || navegando;
  $('#trocar').hidden = !navegando;
  $('#parar').hidden = !navegando;
  $('#remover').hidden = !destino;
}

function marcar(p, nome) {
  if (navegando) return;
  pedido++; destino = p; rota = null;
  desenhar();
  avisar(nome || 'Alfinete marcado', eu ? `${distancia(metros(eu, p))} de você em linha reta` : '');
  botoes();
  if (!nome) nomeDaRua(p, pedido);
}
async function nomeDaRua(p, meu) {
  try {
    const d = await (await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${p.lat}&lon=${p.lng}&accept-language=pt-BR`)).json();
    if (meu === pedido && d.display_name) $('#aviso').textContent = d.address?.road || d.display_name.split(',')[0];
  } catch {}
}

function frase(s) {
  const m = s.maneuver, lado = m.modifier || '', rua = s.name ? ` na ${s.name}` : '';
  if (m.type === 'arrive') return 'chegue ao destino';
  if (/roundabout|rotary/.test(m.type)) return `entre na rotatória e pegue a saída ${m.exit || ''}`;
  if (lado === 'uturn') return 'faça o retorno';
  if (lado.includes('left')) return 'vire à esquerda' + rua;
  if (lado.includes('right')) return 'vire à direita' + rua;
  return 'siga em frente' + rua;
}

// ponto da rota mais perto de p: quanto está fora dela e quanto já andou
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

async function tracar() {
  if (!destino) return;
  if (!eu) return avisar('Ainda não sei onde você está.', 'Permita a localização e tente de novo.');
  const meu = ++pedido;
  ultimoCalculo = Date.now();
  if (!navegando) avisar('Calculando a rota…');
  try {
    const paradas = [eu, destino].map(p => p.lng.toFixed(6) + ',' + p.lat.toFixed(6)).join(';');
    const d = await (await fetch(`https://routing.openstreetmap.de/routed-car/route/v1/driving/${paradas}?overview=full&geometries=geojson&steps=true`)).json();
    if (meu !== pedido) return;
    const r = d.routes[0];
    rota = { caminho: r.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })), duracao: r.duration };
    rota.total = naRota(rota.caminho[0]).total;
    rota.passos = r.legs[0].steps.slice(1).map(s => ({ s, m: naRota({ lat: s.maneuver.location[1], lng: s.maneuver.location[0] }).andado }));
    desenhar();
    if (navegando) return guiar();
    const limites = new google.maps.LatLngBounds();
    [...rota.caminho, eu, destino].forEach(p => limites.extend(p));
    seguir = false; mapa.fitBounds(limites, 40);
    if (tresD) { const meio = limites.getCenter().toJSON(); await lerSolo(meio); camera(meio, Math.max(300, metros(eu, destino) * 1.8), 30, 0); }
    avisar(`${distancia(r.distance)}, cerca de ${Math.max(1, Math.round(r.duration / 60))} min de carro`, 'Rota: © colaboradores do OpenStreetMap.');
  } catch {
    if (meu !== pedido) return;
    avisar('Não consegui traçar a rota.', 'Tente de novo em instantes.');
  }
  botoes();
}

function guiar() {
  if (metros(eu, destino) < 20) { avisar('Você chegou ao destino'); falar('Você chegou ao destino'); return parar(); }
  const r = naRota(eu);
  if (r.fora > Math.max(40, Math.min(precisao, 100)) && Date.now() - ultimoCalculo > 8000) { avisar('Recalculando a rota…'); return tracar(); }
  const falta = Math.max(0, rota.total - r.andado), prox = rota.passos.find(o => o.m > r.andado + 8);
  const acao = prox ? frase(prox.s) : 'siga até o destino', em = prox ? prox.m - r.andado : falta;
  avisar(`Em ${distancia(em)}, ${acao}`, `Faltam ${distancia(falta)}, cerca de ${Math.max(1, Math.round(rota.duracao * falta / (rota.total || 1) / 60))} min`);
  // fala ao saber da curva e de novo quando chega perto
  const chave = acao + (em < 60);
  if (chave !== guiar.ultima) { guiar.ultima = chave; falado = ''; falar(`Em ${Math.round(em / 10) * 10} metros, ${acao}`); }
}

function parar() {
  navegando = false; guiar.ultima = '';
  desenhar();
  tela?.release(); tela = null;
  botoes();
}

function posicao(g) {
  const primeira = !eu;
  eu = { lat: g.coords.latitude, lng: g.coords.longitude };
  precisao = g.coords.accuracy;
  rapido = g.coords.speed > 2.5;
  if (rapido && g.coords.heading >= 0) rumoGps = g.coords.heading;
  Boneco.mover(eu, precisao, g.coords.speed);
  desenhar();
  if (primeira) {
    if (!destino) { mapa.setZoom(17); avisar('Toque em uma rua para colocar um alfinete', 'Ou busque um endereço no alto.'); }
  }
  if (navegando) guiar();
}

window.mapaPronto = () => {
  Boneco.carregar().then(desenhar).catch(e => console.warn('Boneco 3D não carregou', e));
  mapa = new google.maps.Map($('#mapa'), { center: { lat: -2.443, lng: -54.708 }, zoom: 13, mapTypeId: 'roadmap', gestureHandling: 'greedy', clickableIcons: false, streetViewControl: false, fullscreenControl: false, mapTypeControl: true });
  boneco = new google.maps.Marker({ title: 'Você', zIndex: 30, clickable: false });
  alfinete = new google.maps.Marker({ draggable: true, zIndex: 20 });
  circulo = new google.maps.Circle({ strokeWeight: 0, fillColor: '#1a73e8', fillOpacity: 0.12, clickable: false });
  linha = new google.maps.Polyline({ map: mapa, strokeColor: '#1a73e8', strokeWeight: 7, clickable: false });
  mapa.addListener('click', e => marcar(e.latLng.toJSON()));
  alfinete.addListener('dragend', e => marcar(e.latLng.toJSON()));
  mapa.addListener('dragstart', () => { seguir = false; });
  avisar('Procurando sua localização…', 'Você já pode tocar no mapa para colocar um alfinete.');
  if (!navigator.geolocation) return avisar('Este aparelho não informa a localização.');
  navigator.geolocation.watchPosition(posicao, e => avisar(e.code === 1 ? 'Permita o acesso à localização.' : 'Sem sinal de localização.'),
    { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
};

$('#busca').onsubmit = async e => {
  e.preventDefault();
  const q = $('#texto').value.trim();
  if (!q || !mapa || navegando) return;
  avisar('Procurando…');
  try {
    const busca = new URLSearchParams({ format: 'json', limit: 1, countrycodes: 'br', q });
    const c = mapa.getCenter();
    busca.set('viewbox', [c.lng() - 0.3, c.lat() + 0.3, c.lng() + 0.3, c.lat() - 0.3].join());
    const [a] = await (await fetch('https://nominatim.openstreetmap.org/search?' + busca)).json();
    if (!a) return avisar('Não achei esse lugar.', 'Tente rua e cidade.');
    const p = { lat: Number(a.lat), lng: Number(a.lon) };
    seguir = false; mapa.setCenter(p); mapa.setZoom(17);
    marcar(p, a.display_name.split(',').slice(0, 2).join(','));
  } catch { avisar('A busca falhou.', 'Toque no mapa para marcar o alfinete.'); }
};
// a bússola só liga a partir de um toque (exigência do iPhone)
addEventListener('click', ligarBussola);
$('#rotaBtn').onclick = tracar;
$('#iniciar').onclick = () => $('#garagem').showModal();
$('#trocar').onclick = () => $('#garagem').showModal();
$('#ver3d').onclick = alternar3d;
for (const b of document.querySelectorAll('[data-carro]')) b.onclick = () => {
  carro = b.dataset.carro;
  $('#garagem').close();
  ligarBussola();
  if (navegando) return desenhar();
  if (!eu || !destino) return;
  navegando = true; seguir = true;
  navigator.wakeLock?.request('screen').then(t => tela = t).catch(() => {});
  mapa.setCenter(eu); mapa.setZoom(18);
  botoes(); desenhar(); guiar();
};
$('#parar').onclick = () => { parar(); avisar('Navegação encerrada'); };
$('#remover').onclick = () => {
  pedido++; destino = rota = null; parar(); avisar('Toque em uma rua para colocar um alfinete');
};
$('#eu').onclick = () => { seguir = true; if (eu) { mapa.setZoom(18); desenhar(); } };
$('#voz').onclick = e => {
  voz = !voz; e.target.textContent = voz ? 'Voz ligada' : 'Voz desligada'; e.target.setAttribute('aria-pressed', voz);
  if (!voz) window.speechSynthesis?.cancel();
};

window.gm_authFailure = () => avisar('A chave do Google Maps foi recusada.');
const s = document.createElement('script');
s.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_KEY}&v=weekly&loading=async&callback=mapaPronto`;
s.onerror = () => avisar('Não foi possível carregar o Google Maps.');
document.head.append(s);
