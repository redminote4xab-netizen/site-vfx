// bússola: para onde o celular está apontando (0 = norte)
const bussola = { graus: null, ligada: false, ultimo: 0, ouvintes: [] };
function lerBussola(e) {
  const rad = Math.PI / 180, tela = screen.orientation?.angle ?? window.orientation ?? 0;
  let h;
  if (e.webkitCompassHeading != null) h = e.webkitCompassHeading + tela; // iPhone
  else {
    if (!e.absolute || e.alpha == null) return;
    // soma o topo do aparelho (deitado) com a câmera traseira (em pé)
    const x = e.beta * rad, y = e.gamma * rad, z = e.alpha * rad;
    const topo = Math.atan2(-Math.cos(x) * Math.sin(z), Math.cos(x) * Math.cos(z)) + tela * rad, peso = Math.abs(Math.cos(x));
    const vx = -Math.cos(z) * Math.sin(y) - Math.sin(z) * Math.sin(x) * Math.cos(y);
    const vy = -Math.sin(z) * Math.sin(y) + Math.cos(z) * Math.sin(x) * Math.cos(y);
    h = Math.atan2(peso * Math.sin(topo) + vx, peso * Math.cos(topo) + vy) / rad;
  }
  // suaviza o tremido do sensor
  const antes = bussola.graus ?? h, giro = ((h - antes + 540) % 360) - 180;
  bussola.graus = (antes + giro * 0.3 + 360) % 360;
  if (Date.now() - bussola.ultimo < 150) return;
  bussola.ultimo = Date.now();
  bussola.ouvintes.forEach(f => f(bussola.graus));
}
// precisa ser chamada direto de um toque: o iPhone só libera o sensor assim
async function ligarBussola() {
  if (bussola.ligada || !window.DeviceOrientationEvent) return;
  try {
    if (DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted') return;
  } catch { return; }
  bussola.ligada = true;
  addEventListener('deviceorientationabsolute', lerBussola);
  addEventListener('deviceorientation', lerBussola);
}
