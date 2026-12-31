// desenho do bonequinho, carro, alfinete e rota, no mapa 2D e no 3D
let tresD = false, m3 = null, pecas3 = {}, carro = null, solo = null, soloEm = null, rumoGps = null, rapido = false, mostrado = null, quadro;
const CARROS = {
  hilux: { arquivo: 'modelos/TOYOTA HILUX.glb', frente: 0, cor: '#e8edf0', cacamba: true },
  fox: { arquivo: 'modelos/VW FOX.glb', frente: 180, cor: '#d9363e' },
};
const svg = s => 'data:image/svg+xml,' + encodeURIComponent(s);
// bonequinho com volume (luz e sombra)
const BONECO = svg('<svg xmlns="http://www.w3.org/2000/svg" width="48" height="64" viewBox="0 0 48 64"><defs><radialGradient id="c" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffe2c4"/><stop offset="1" stop-color="#b9774a"/></radialGradient><linearGradient id="r" x1="0" x2="1"><stop offset="0" stop-color="#6fb1ff"/><stop offset=".5" stop-color="#1a73e8"/><stop offset="1" stop-color="#0b3f86"/></linearGradient></defs><ellipse cx="24" cy="59" rx="15" ry="5" fill="#0006"/><path d="M15 42h8v16a4 3 0 0 1-8 0zm10 0h8v16a4 3 0 0 1-8 0z" fill="#27344d"/><path d="M11 29q0-8 13-8t13 8v14q-13 6-26 0z" fill="url(#r)" stroke="#fff" stroke-width="1.5"/><circle cx="24" cy="13" r="11" fill="url(#c)" stroke="#fff" stroke-width="1.5"/></svg>');
// carro visto de cima, para o mapa 2D
const carro2d = graus => svg(`<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60" viewBox="0 0 60 60"><g transform="rotate(${Math.round(graus)} 30 30)"><rect x="17" y="6" width="26" height="48" rx="9" fill="${CARROS[carro].cor}" stroke="#111" stroke-width="2"/><path d="M20 21q10-5 20 0l-2 7H22z" fill="#1c2b3a"/>${CARROS[carro].cacamba ? '<rect x="20" y="36" width="20" height="15" fill="#555"/>' : '<path d="M22 43h16l2 6H20z" fill="#1c2b3a"/>'}<path d="M20 9h6m8 0h6" stroke="#ffd23f" stroke-width="3"/></g></svg>`);
const rumo = (a, b) => Math.atan2((b.lng - a.lng) * Math.cos(a.lat * Math.PI / 180), b.lat - a.lat) * 180 / Math.PI;

// onde o carro aparece e para onde aponta
function estadoCarro() {
  let p = eu, caminho = rumoGps;
  if (rota) {
    const r = naRota(eu);
    let m = r.andado;
    for (let i = 1; i < rota.caminho.length; i++) {
      const a = rota.caminho[i - 1], b = rota.caminho[i], c = metros(a, b);
      if (m <= c || i === rota.caminho.length - 1) {
        const t = c ? Math.min(1, m / c) : 0;
        if (r.fora <= Math.max(8, Math.min(precisao, 20))) p = { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t };
        caminho = rumo(a, b);
        break;
      }
      m -= c;
    }
  }
  const graus = rapido || bussola.graus === null ? caminho ?? 0 : bussola.graus;
  return { p, graus: (graus + 360) % 360 };
}

function desenhar() {
  if (!mapa) return;
  const dirigindo = navegando && eu && carro, alvo = dirigindo ? estadoCarro() : eu && { p: eu, graus: bussola.graus ?? 0 };
  if (tresD) return desenhar3d(alvo, dirigindo);
  const vivo = Boneco.pronto && !dirigindo && alvo;
  Boneco.viraCamera = 0;
  if (vivo) { Boneco.olhar(bussola.graus); Boneco.mostrar(mapa, alvo.p); } else Boneco.esconder();
  if (alvo) {
    boneco.setMap(vivo ? null : mapa); boneco.setPosition(alvo.p);
    boneco.setIcon(dirigindo ? { url: carro2d(alvo.graus), anchor: new google.maps.Point(30, 30) } : { url: BONECO, anchor: new google.maps.Point(24, 58) });
    circulo.setMap(mapa); circulo.setCenter(eu); circulo.setRadius(precisao);
    if (seguir) mapa.panTo(alvo.p);
  }
  alfinete.setMap(destino ? mapa : null); if (destino) alfinete.setPosition(destino);
  linha.setPath(rota ? rota.caminho : []);
}

async function lerSolo(p) {
  if (soloEm && metros(p, soloEm) < 300) return;
  soloEm = p;
  try {
    const { ElevationService } = await google.maps.importLibrary('elevation');
    solo = (await new ElevationService().getElevationForLocations({ locations: [p] })).results[0].elevation;
  } catch { solo = null; }
}
const camera = (p, range, tilt, heading) => m3.flyCameraTo({ endCamera: { center: { ...p, altitude: solo ?? 0 }, range: solo === null ? range * 3 : range, tilt: solo === null ? 0 : tilt, heading }, durationMillis: 700 });

async function desenhar3d(alvo, dirigindo) {
  const { Model3DElement, Marker3DElement, Polyline3DElement } = await google.maps.importLibrary('maps3d');
  if (!tresD) return;
  Boneco.esconder();
  Boneco.viraCamera = m3.heading || 0;
  Boneco.olhar(bussola.graus);
  const peca = (nome, criar) => pecas3[nome] || (m3.append(pecas3[nome] = criar()), pecas3[nome]);
  const tirar = nome => { pecas3[nome]?.remove(); delete pecas3[nome]; };
  if (alvo && !dirigindo) {
    peca('boneco', () => {
      const m = new Marker3DElement(), t = document.createElement('template'), img = new Image(Boneco.pronto ? 80 : 48, Boneco.pronto ? 110 : 64);
      img.src = Boneco.pronto ? Boneco.foto() : BONECO; t.content.append(img); m.append(t); return m;
    }).position = alvo.p;
    tirar('carro');
  }
  if (dirigindo) {
    tirar('boneco');
    const c = peca('carro', () => new Model3DElement({ altitudeMode: 'CLAMP_TO_GROUND', scale: 2.5 }));
    if (mostrado !== carro) { c.src = encodeURI(CARROS[carro].arquivo); mostrado = carro; }
    const de = pecas3.onde || alvo, giro = ((alvo.graus - de.graus + 540) % 360) - 180, inicio = performance.now();
    cancelAnimationFrame(quadro);
    const passo = agora => {
      const t = Math.max(0, Math.min(1, (agora - inicio) / 500));
      pecas3.onde = { p: { lat: de.p.lat + (alvo.p.lat - de.p.lat) * t, lng: de.p.lng + (alvo.p.lng - de.p.lng) * t }, graus: de.graus + giro * t };
      c.position = { ...pecas3.onde.p, altitude: 0 };
      c.orientation = { heading: (pecas3.onde.graus + CARROS[carro].frente + 720) % 360, tilt: 270, roll: 0 };
      if (t < 1) quadro = requestAnimationFrame(passo);
    };
    passo(inicio);
  } else { delete pecas3.onde; mostrado = null; }
  if (destino) peca('pino', () => new Marker3DElement()).position = destino; else tirar('pino');
  if (rota) peca('linha', () => new Polyline3DElement({ altitudeMode: 'CLAMP_TO_GROUND', strokeColor: '#1a73e8', strokeWidth: 8 })).path = rota.caminho;
  else tirar('linha');
  if (alvo && seguir) {
    await lerSolo(alvo.p);
    camera(alvo.p, dirigindo ? 80 : 250, dirigindo ? 65 : 55, dirigindo ? alvo.graus : m3.heading || 0);
  }
}

async function alternar3d() {
  if (!mapa) return;
  if (!m3) {
    try {
      const { Map3DElement } = await google.maps.importLibrary('maps3d');
      const c = eu || mapa.getCenter().toJSON();
      await lerSolo(c);
      if (m3) return;
      m3 = new Map3DElement({ center: { ...c, altitude: solo ?? 0 }, range: 600, tilt: 55, mode: 'HYBRID', gestureHandling: 'GREEDY' });
      m3.addEventListener('gmp-click', e => { e.preventDefault(); if (e.position) marcar({ lat: e.position.lat, lng: e.position.lng }); });
      m3.addEventListener('pointerdown', () => { seguir = false; });
      $('#mapa3d').append(m3);
    } catch { return avisar('O mapa 3D não abriu neste aparelho.'); }
  }
  tresD = !tresD;
  $('#mapa').hidden = tresD; $('#mapa3d').hidden = !tresD;
  $('#ver3d').textContent = tresD ? 'Mapa 2D' : 'Mapa 3D';
  desenhar();
  if (!tresD) return;
  if (!eu && !destino) return;
  if (!seguir) { const p = destino || eu; await lerSolo(p); camera(p, 300, 55, 0); }
}
bussola.ouvintes.push(desenhar);

// no mapa 3D o boneco é atualizado por fotos (o Google não anima os ossos do GLB ali)
let ultimaFoto = '';
setInterval(() => {
  const m = pecas3.boneco;
  if (!tresD || !m || !Boneco.pronto) return;
  const foto = Boneco.foto();
  if (foto === ultimaFoto) return;
  ultimaFoto = foto;
  const t = document.createElement('template'), img = new Image(80, 110);
  img.src = foto;
  img.decode().then(() => { t.content.append(img); m.replaceChildren(t); }).catch(() => {});
}, 160);
