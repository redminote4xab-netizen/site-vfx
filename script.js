const intro = document.querySelector('.intro'), story = document.querySelector('.story');
const full = document.querySelector('.full'), masked = document.querySelector('.masked');
const after = document.querySelector('.after'), scenes = [...document.querySelectorAll('article')];
const scan = document.querySelector('.scan');
const limit = v => Math.max(0, Math.min(1, v));
const progress = el => limit(-el.getBoundingClientRect().top / (el.offsetHeight - innerHeight));

function update() {
  // 1. A imagem encolhe até virar a logo
  const p = target.p, x = limit(p / 0.75), z = x * x * (3 - 2 * x);
  const end = Math.min(innerWidth * 0.8, 760), start = Math.max(innerWidth, innerHeight * 2) * 14;
  const w = start * Math.pow(end / start, z), h = w * 271 / 600;
  // ponto sólido da logo (centro do tridente) que preenche a tela no início
  const fy = 0.56 - 0.06 * z;
  const pos = `${innerWidth / 2 - w * 0.5}px ${innerHeight / 2 - h * fy}px`;
  for (const k of ['maskSize', 'webkitMaskSize']) masked.style[k] = `${w}px ${h}px`;
  for (const k of ['maskPosition', 'webkitMaskPosition']) masked.style[k] = pos;
  full.style.opacity = 1 - limit(p / 0.25);
  full.style.visibility = p < 0.25 ? 'visible' : 'hidden';  // invisível não recebe toque
  after.style.opacity = limit((p - 0.7) / 0.15);

  // 2. Mesma câmera: uma linha varre a tela e transforma o terreno
  const s = target.s * 2;  // 0 = topografia, 1 = loteamento, 2 = humanizada
  const sweep = i => limit((s - i + 0.75) / 0.5);
  scan.style.opacity = 0;
  scenes.forEach((el, i) => {
    const o = i ? sweep(i) : 1, next = i < 2 ? sweep(i + 1) : 0;
    el.style.clipPath = `inset(0 ${(1 - o) * 100}% 0 0)`;
    el.style.setProperty('--zoom', 1.1 - target.s * 0.1);
    el.style.setProperty('--text', (i ? limit(o * 3 - 2) : 1) * limit(1 - next * 3));
    if (i && o > 0 && o < 1) { scan.style.opacity = 1; scan.style.left = o * 100 + '%'; }
  });
}

// Rolagem com inércia: os valores perseguem a posição real suavemente
const target = { p: 0, s: 0 };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
function loop() {
  const k = calm ? 1 : 0.085;
  target.p += (progress(intro) - target.p) * k;
  target.s += (progress(story) - target.s) * k;
  update();
  requestAnimationFrame(loop);
}

// Vídeo do topo: toca sem som e pausa quando sai da tela
const video = document.querySelector('.masked video');
video.muted = true;  // o celular só toca sozinho se estiver sem som
const play = () => video.play().catch(() => {});
if (calm) { video.autoplay = false; video.pause(); }
else {
  new IntersectionObserver(([e]) => e.isIntersecting ? play() : video.pause()).observe(intro);
  // alguns celulares (economia de bateria) só liberam o vídeo depois do primeiro toque
  addEventListener('touchstart', () => { if (progress(intro) < 1) play(); }, { once: true, passive: true });
}

const frame = document.querySelector('.frame');
frame.querySelector('input').oninput = e => frame.style.setProperty('--pos', e.target.value + '%');

loop();
