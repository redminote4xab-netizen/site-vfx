// Modo navegar: mapa comum (estilo Google Maps) com a posição real do cliente
const real = { aberto: false, mapa: null, boneco: null, seta: null, circulo: null, linha: null, gps: null, eu: null, seguir: true, destino: null, pedido: 0 };

const BONECO = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44"><circle cx="22" cy="22" r="19" fill="#1a73e8" stroke="#fff" stroke-width="4"/><circle cx="22" cy="14" r="5" fill="#fff"/><path d="M15 33V25q0-5 7-5t7 5v8h-4v-6h-1v6h-4v-6h-1v6z" fill="#fff"/></svg>');

function apontarBoneco() {
  if (!real.aberto || !real.seta || bussola.graus === null) return;
  real.seta.setIcon({ path: 'M0 -34 L9 -20 L-9 -20 Z', rotation: bussola.graus, fillColor: '#1a73e8', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2 });
}
bussola.ouvintes.push(apontarBoneco);

// rota pelas ruas da posição atual até o lote tocado
async function rotaNoMapa() {
  const lote = real.destino, pedido = ++real.pedido;
  if (!lote || !real.eu) return;
  let caminho = [real.eu, lote.centro], texto;
  try {
    const paradas = [real.eu, lote.centro].map(p => p.lng.toFixed(6) + ',' + p.lat.toFixed(6)).join(';');
    const d = await (await fetch(`https://routing.openstreetmap.de/routed-car/route/v1/driving/${paradas}?overview=full&geometries=geojson`)).json();
    caminho = d.routes[0].geometry.coordinates.map(([lng, lat]) => ({ lat, lng })).concat(lote.centro);
    texto = `${distancia(d.routes[0].distance)} até o lote ${lote.numero}. Rota: © OpenStreetMap.`;
  } catch {
    texto = `Lote ${lote.numero} a ${distancia(metros(real.eu, lote.centro))} em linha reta.`;
  }
  if (pedido !== real.pedido || !real.aberto) return;
  real.linha.setPath(caminho);
  $('#mapaAviso').textContent = texto;
}

function mostrarPosicao(g) {
  if (!real.aberto) return;
  const primeira = !real.eu;
  real.eu = { lat: g.coords.latitude, lng: g.coords.longitude };
  for (const m of [real.boneco, real.seta]) { m.setPosition(real.eu); m.setMap(real.mapa); }
  real.circulo.setCenter(real.eu); real.circulo.setRadius(g.coords.accuracy); real.circulo.setMap(real.mapa);
  if (real.seguir) real.mapa.panTo(real.eu);
  if (primeira) real.mapa.setZoom(18);
  if (primeira && real.destino) rotaNoMapa();
  else if (!real.destino) $('#mapaAviso').textContent = `Você está aqui (precisão de ${distancia(g.coords.accuracy)}). Toque em um lote para ver o caminho.`;
}

async function abrirModoMapa() {
  if (!window.google?.maps?.importLibrary || !lotes.length) return alert('O mapa ainda está carregando. Tente de novo em instantes.');
  ligarBussola();
  desligar();
  Object.assign(real, { aberto: true, eu: null, seguir: true, destino: atual });
  $('#modoMapa').hidden = false;
  $('#mapaAviso').textContent = 'Procurando sua localização…';
  const { Map, Polygon, Polyline, Circle } = await google.maps.importLibrary('maps');
  const { Marker } = await google.maps.importLibrary('marker');
  if (!real.aberto) return;
  if (!real.mapa) {
    real.mapa = new Map($('#mapaReal'), { center: media(lotes.map(l => l.centro)), zoom: 16, mapTypeId: 'roadmap', gestureHandling: 'greedy', mapTypeControl: true, streetViewControl: false, fullscreenControl: false });
    real.mapa.addListener('dragstart', () => { real.seguir = false; });
    for (const l of lotes) new Polygon({ paths: l.pontos, map: real.mapa, strokeColor: '#0b8f4d', strokeWeight: 1.5, fillColor: '#2cf58a', fillOpacity: 0.2 })
      .addListener('click', () => { real.destino = l; escolher(l, false); rotaNoMapa(); });
    real.linha = new Polyline({ map: real.mapa, strokeColor: '#1a73e8', strokeWeight: 6, clickable: false });
    real.boneco = new Marker({ icon: { url: BONECO, anchor: new google.maps.Point(22, 22) }, title: 'Você', zIndex: 30 });
    real.seta = new Marker({ icon: { path: 'M0 0' }, clickable: false, zIndex: 29 });
    real.circulo = new Circle({ strokeWeight: 0, fillColor: '#1a73e8', fillOpacity: 0.12, clickable: false });
  }
  real.linha.setPath([]);
  if (!navigator.geolocation) return void ($('#mapaAviso').textContent = 'Este aparelho não informa a localização.');
  navigator.geolocation.clearWatch(real.gps);
  real.gps = navigator.geolocation.watchPosition(mostrarPosicao,
    e => { $('#mapaAviso').textContent = e.code === 1 ? 'Permita o acesso à localização.' : 'Sem sinal de localização.'; },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
}

$('#abrirMapa').onclick = abrirModoMapa;
$('#mapaEu').onclick = () => { real.seguir = true; if (real.eu) { real.mapa.panTo(real.eu); real.mapa.setZoom(18); } };
$('#mapaSair').onclick = () => {
  real.aberto = false;
  navigator.geolocation?.clearWatch(real.gps);
  $('#modoMapa').hidden = true;
};
