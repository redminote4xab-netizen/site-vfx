// Bonequinho 3D (modelos/boneco.glb): parado respira, em movimento anda e vira para o lado do passo
const Boneco = (() => {
  const L = 80, A = 110, CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0/';
  const b = { pronto: false };
  let render, cena, camera, giro, corpo, ossos = {}, overlay, mapaAtual, de, para, inicio = 0, giroOsso, angulo;
  let andaAte = 0, anterior = null, rumoPasso = null, parado = 180, fase = 0, forca = 0, yaw = 0, antes = 0, pes = 100;
  const caixa = document.createElement('div');
  caixa.style.cssText = `position:absolute;width:${L}px;height:${A}px;pointer-events:none`;

  // chame a cada leitura do GPS
  b.mover = (p, precisao, velocidade) => {
    if (!anterior) return void (anterior = p);
    const d = metros(anterior, p), andou = d > Math.max(2.5, Math.min(precisao, 15) * 0.4);
    if (andou) rumoPasso = rumo(anterior, p);
    if (andou) anterior = p;
    if (andou || velocidade > 0.5) andaAte = performance.now() + 3000;
  };
  // para onde olha parado (bússola); 180 = de frente para quem vê
  b.olhar = graus => { parado = graus ?? 180; };

  const atual = agora => {
    const t = Math.min(1, (agora - inicio) / 1000);
    return { lat: de.lat + (para.lat - de.lat) * t, lng: de.lng + (para.lng - de.lng) * t };
  };
  b.mostrar = (mapa, p) => {
    const agora = performance.now();
    if (!para || metros(para, p) > 80) { de = para = p; inicio = agora; }
    else if (para.lat !== p.lat || para.lng !== p.lng) { de = atual(agora); para = p; inicio = agora; }
    if (!overlay) {
      overlay = new google.maps.OverlayView();
      overlay.onAdd = () => overlay.getPanes().overlayLayer.append(caixa);
      overlay.draw = posicionar;
      overlay.onRemove = () => caixa.remove();
    }
    if (mapaAtual !== mapa) { mapaAtual = mapa; caixa.append(render.domElement); overlay.setMap(mapa); }
  };
  b.esconder = () => { if (mapaAtual) { overlay.setMap(null); mapaAtual = null; } };
  function posicionar() {
    const proj = overlay.getProjection();
    if (!proj || !para) return;
    const q = proj.fromLatLngToDivPixel(new google.maps.LatLng(atual(performance.now())));
    caixa.style.left = q.x - L / 2 + 'px';
    caixa.style.top = q.y - pes + 'px';
  }

  // foto do quadro atual, usada no mapa 3D
  b.foto = () => { render.render(cena, camera); return render.domElement.toDataURL(); };
  b.andando = () => performance.now() < andaAte;
  b.viraCamera = 0;

  // gira o osso a partir da pose original, nos eixos do boneco (x = lado, y = altura, z = frente)
  function osso(nome, x = 0, y = 0, z = 0) {
    const o = ossos['mixamorig' + nome];
    if (o) o.quaternion.copy(o.userData.pai).invert().multiply(giroOsso.setFromEuler(angulo.set(x, y, z))).multiply(o.userData.pai).multiply(o.userData.pose);
  }
  function quadro(agora) {
    requestAnimationFrame(quadro);
    const dt = Math.min(0.05, (agora - antes) / 1000 || 0); antes = agora;
    forca += ((b.andando() ? 1 : 0) - forca) * Math.min(1, dt * 8);
    fase += dt * 7.5 * (forca > 0.02 ? 1 : 0);
    const s = Math.sin(fase), c = Math.cos(fase), respira = Math.sin(agora / 600);
    // pernas (e joelhos) alternadas; braços no sentido contrário
    osso('LeftUpLeg', 0.5 * s * forca); osso('RightUpLeg', -0.5 * s * forca);
    osso('LeftLeg', Math.max(0, -c) * 0.9 * forca); osso('RightLeg', Math.max(0, c) * 0.9 * forca);
    // o modelo vem de braços abertos: z abaixa os braços, x balança
    osso('LeftArm', -0.5 * s * forca, 0, -1.3 - respira * 0.02);
    osso('RightArm', 0.5 * s * forca, 0, 1.3 + respira * 0.02);
    osso('LeftForeArm', 0, -0.2 - 0.3 * forca); osso('RightForeArm', 0, 0.2 + 0.3 * forca);
    osso('Spine1', respira * 0.015 + 0.06 * forca, s * 0.08 * forca);
    osso('Head', 0, -s * 0.05 * forca);
    corpo.position.y = Math.abs(c) * 0.04 * forca;

    const graus = (b.andando() && rumoPasso !== null ? rumoPasso : parado) - b.viraCamera;
    const alvo = Math.PI - graus * Math.PI / 180;
    yaw += Math.atan2(Math.sin(alvo - yaw), Math.cos(alvo - yaw)) * Math.min(1, dt * 7);
    giro.rotation.y = yaw;
    if (mapaAtual) { posicionar(); render.render(cena, camera); }
  }

  b.carregar = async () => {
    const THREE = await import(CDN + '+esm');
    const { GLTFLoader } = await import(CDN + 'examples/jsm/loaders/GLTFLoader.js/+esm');
    const { scene } = await new GLTFLoader().loadAsync('modelos/boneco.glb?v=3');
    scene.updateMatrixWorld(true);
    scene.traverse(o => {
      if (o.isMesh) o.frustumCulled = false;
      if (!o.isBone) return;
      ossos[o.name] = o;
      o.userData = { pose: o.quaternion.clone(), pai: o.parent.getWorldQuaternion(new THREE.Quaternion()) };
    });
    giroOsso = new THREE.Quaternion(); angulo = new THREE.Euler();
    const caixa3d = new THREE.Box3().setFromObject(scene, true);
    scene.scale.multiplyScalar(1.85 / (caixa3d.max.y - caixa3d.min.y)); // mesma altura para qualquer modelo
    render = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    render.setPixelRatio(Math.min(devicePixelRatio, 2));
    render.setSize(L, A);
    cena = new THREE.Scene();
    cena.add(new THREE.HemisphereLight(0xffffff, 0x556070, 2.4));
    const sol = new THREE.DirectionalLight(0xffffff, 1.6); sol.position.set(2, 4, 3); cena.add(sol);
    const sombra = new THREE.Mesh(new THREE.CircleGeometry(0.4, 32), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.3 }));
    sombra.rotation.x = -Math.PI / 2; cena.add(sombra);
    giro = new THREE.Group(); corpo = new THREE.Group(); corpo.add(scene); giro.add(corpo); cena.add(giro);
    const h = 2.4, w = h * L / A;
    camera = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0.1, 20);
    camera.position.set(0, 2.9, 5.5); camera.lookAt(0, 0.9, 0); camera.updateMatrixWorld();
    pes = (1 - new THREE.Vector3().project(camera).y) / 2 * A;
    b.pronto = true;
    requestAnimationFrame(quadro);
  };
  return b;
})();
