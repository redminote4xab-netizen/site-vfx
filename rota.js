// Como chegar: rota do ponto do cliente até o lote selecionado (serviços gratuitos do OpenStreetMap, sem chave)
const rota = { origem: null, pontos: [], caminho: [], modo: null, pecas: [], pedido: 0 };
const metros = (a, b) => Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos(a.lat * Math.PI / 180)) * 111195;
const distancia = m => m < 1000 ? Math.round(m) + ' m' : (m / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' km';
const simples = p => ({ lat: typeof p.lat === 'function' ? p.lat() : p.lat, lng: typeof p.lng === 'function' ? p.lng() : p.lng });
const dizer = t => { document.querySelector('#rotaTexto').textContent = t; };

// chamado em todo clique no mapa; devolve true quando o clique era para a rota
function cliqueRota(p) {
  if (!rota.modo || !p) return false;
  const ponto = simples(p);
  if (rota.modo === 'origem') { rota.origem = ponto; rota.pontos = []; rota.caminho = []; }
  else {
    // encaixa o ponto novo na ordem em que o caminho passa por perto dele
    const onde = q => rota.caminho.reduce((m, c, i) => metros(c, q) < metros(rota.caminho[m], q) ? i : m, 0);
    const i = rota.pontos.findIndex(q => onde(q) > onde(ponto));
    rota.pontos.splice(i < 0 ? rota.pontos.length : i, 0, ponto);
  }
  // o mesmo clique pode chegar duas vezes (lote e mapa): desliga o modo depois
  rota.modo = null;
  tracarRota();
  return true;
}

// resumo: distância, rua de saída e tempo
function explicar(r, resto, lote) {
  const caixa = document.querySelector('#rotaTexto'); caixa.textContent = '';
  rota.passos = r.legs.flatMap(leg => leg.steps);
  const saida = rota.passos.find(p => p.name)?.name || 'rua sem nome no mapa';
  const chegada = String(lote.confrontantes || '').split(',').map(c => c.trim()).find(c => /^(RUA|AVENIDA|AV\.|TRAVESSA|ALAMEDA|ESTRADA|RODOVIA)\b/i.test(c));
  const destino = `lote ${lote.numero}` + (lote.quadra === 'SEM QUADRA' ? '' : `, quadra ${lote.quadra}`) + (chegada ? ` (${chegada})` : '');
  el('strong', `${distancia(r.distance + resto)} até o ${destino}`, el('p', '', caixa));
  el('p', `Saindo de: ${saida}. Tempo de carro: cerca de ${Math.max(1, Math.round(r.duration / 60))} min.`, caixa);
  el('small', 'Rota: © colaboradores do OpenStreetMap.', caixa);
}

async function desenharRota(trajeto, fim) {
  rota.pecas.forEach(tirar => tirar()); rota.pecas = [];
  if (!mapa) return;
  const marcas = [[nav.ligado ? null : rota.origem, 'A'], ...rota.pontos.map((p, i) => [p, String(i + 1), i]), [fim, 'Lote']].filter(m => m[0]);
  // liga o ponto de partida à rua mais próxima
  const trechos = [[trajeto.length && rota.origem ? [rota.origem, trajeto[0]] : [], '#ffffff', 3], [trajeto, '#00b7ff', 6], [trajeto.length ? [trajeto.at(-1), fim] : [], '#ffffff', 3]].filter(t => t[0].length > 1);
  if (plano) {
    const { Polyline } = await google.maps.importLibrary('maps');
    for (const [path, strokeColor, strokeWeight] of trechos) { const l = new Polyline({ path, map: mapa, strokeColor, strokeWeight, clickable: false, zIndex: 5 }); rota.pecas.push(() => l.setMap(null)); }
    for (const [position, label, i] of marcas) {
      const arrasta = label !== 'Lote';
      const m = new google.maps.Marker({ position, label, map: mapa, draggable: arrasta, zIndex: 6 });
      if (arrasta) m.addListener('dragend', e => { if (i === undefined) rota.origem = simples(e.latLng); else rota.pontos[i] = simples(e.latLng); tracarRota(); });
      rota.pecas.push(() => m.setMap(null));
    }
  } else {
    const { Polyline3DElement, Marker3DElement } = await google.maps.importLibrary('maps3d');
    for (const [path, strokeColor, strokeWidth] of trechos) { const l = new Polyline3DElement({ altitudeMode: 'CLAMP_TO_GROUND', strokeColor, strokeWidth, zIndex: 11 }); l.path = path; mapa.append(l); rota.pecas.push(() => l.remove()); }
    for (const [position, label] of marcas) { const m = new Marker3DElement({ position, label }); mapa.append(m); rota.pecas.push(() => m.remove()); }
  }
}

async function tracarRota() {
  const pedido = ++rota.pedido;
  if (!rota.origem) { desenharRota([], null); return dizer(''); }
  if (!atual) return dizer('Escolha um lote para ver a rota.');
  const fim = atual.centro;
  dizer('Calculando a rota…');
  try {
    if (typeof rota.origem === 'string') {
      // procura o endereço dando preferência à região do loteamento
      const busca = new URLSearchParams({ format: 'json', limit: 1, countrycodes: 'br', q: rota.origem, viewbox: [fim.lng - 0.3, fim.lat + 0.3, fim.lng + 0.3, fim.lat - 0.3].join() });
      const achados = await (await fetch('https://nominatim.openstreetmap.org/search?' + busca)).json();
      if (pedido !== rota.pedido) return;
      if (!achados.length) { rota.origem = null; return dizer('Não achei esse endereço. Tente rua e cidade, ou marque o alfinete no mapa.'); }
      rota.origem = { lat: Number(achados[0].lat), lng: Number(achados[0].lon) };
    }
    const paradas = [rota.origem, ...rota.pontos, fim].map(p => p.lng.toFixed(6) + ',' + p.lat.toFixed(6)).join(';');
    const resposta = await fetch(`https://routing.openstreetmap.de/routed-car/route/v1/driving/${paradas}?overview=full&geometries=geojson&steps=true`);
    const dados = await resposta.json();
    if (pedido !== rota.pedido) return;
    if (dados.code !== 'Ok') throw new Error(dados.message || dados.code);
    const r = dados.routes[0];
    rota.caminho = r.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));
    const resto = metros(rota.caminho.at(-1), fim);
    explicar(r, resto, atual);
    desenharRota(rota.caminho, fim);
  } catch (e) {
    if (pedido !== rota.pedido) return;
    console.warn('Rota:', e);
    if (typeof rota.origem === 'string') { rota.origem = null; return dizer('A busca de endereço falhou. Marque o alfinete no mapa.'); }
    rota.aviso = `Em linha reta são ${distancia(metros(rota.origem, fim))}. O serviço de rotas não respondeu; tente de novo em instantes.`;
    dizer(rota.aviso);
    desenharRota([rota.origem, fim], fim);
  }
}

function rotaMudouLote() {
  document.querySelector('#navegar').hidden = nav.ligado || !atual;
  if (rota.destino === atual) return;
  rota.destino = atual; rota.pontos = [];
  if (rota.origem) tracarRota();
}

document.querySelector('#rotaBuscar').onclick = () => {
  const texto = document.querySelector('#rotaEndereco').value.trim();
  if (!texto) return dizer('Digite o endereço de onde você vai sair.');
  Object.assign(rota, { origem: texto, pontos: [], caminho: [], modo: null });
  tracarRota();
};
document.querySelector('#rotaEndereco').onkeydown = e => { if (e.key === 'Enter') document.querySelector('#rotaBuscar').click(); };
document.querySelector('#rotaAlfinete').onclick = () => { rota.modo = 'origem'; dizer('Toque no mapa no lugar de onde você vai sair.'); };
document.querySelector('#rotaPonto').onclick = () => {
  if (rota.caminho.length < 2) return dizer(rota.origem ? rota.aviso : 'Primeiro trace uma rota.');
  rota.modo = 'ponto'; dizer('Toque na rua por onde a rota deve passar.');
};
document.querySelector('#rotaLimpar').onclick = () => {
  Object.assign(rota, { origem: null, pontos: [], caminho: [], modo: null });
  tracarRota();
};
