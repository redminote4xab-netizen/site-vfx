// Camada de dados: Firebase de verdade, ou demonstração salva só neste navegador
const Dados = (() => {
  if (FIREBASE_CONFIG) {
    firebase.initializeApp(FIREBASE_CONFIG);
    const auth = firebase.auth(), db = firebase.firestore(), cofre = firebase.storage();
    // manda um arquivo para o Google Drive (Apps Script)
    async function paraDrive(arquivo, cliente) {
      if (!DRIVE_URL) throw new Error('o envio de arquivos ainda não foi configurado.');
      const conteudo = await new Promise((ok, falha) => {
        const leitor = new FileReader();
        leitor.onload = () => ok(leitor.result.split(',')[1] || '');
        leitor.onerror = () => falha(leitor.error);
        leitor.readAsDataURL(arquivo);
      });
      const idToken = await auth.currentUser.getIdToken();
      // corpo em texto simples: o Apps Script não aceita a pré-consulta do CORS
      const r = await fetch(DRIVE_URL, { method: 'POST', body: JSON.stringify({ acao: 'enviar', idToken, cliente, nomeArquivo: arquivo.name, conteudo }) });
      const resposta = await r.json();
      if (!resposta.ok) throw new Error(resposta.erro);
    }
    return {
      demo: false,
      entrar: () => auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()).then(r => r.user),
      sair: () => auth.signOut(),
      usuario: () => auth.currentUser,
      admin: u => u.email === ADMIN_EMAIL,
      aoMudarUsuario: cb => auth.onAuthStateChanged(u => {
        if (u) db.doc('clientes_site/' + u.uid).set({ nome: u.displayName, email: u.email, ultimo: Date.now() }).catch(console.error);
        cb(u);
      }),
      async criar(p, arquivos = []) {
        const doc = db.collection('pedidos').doc(), enviados = [];
        for (const a of arquivos) {
          await paraDrive(a, p.nome);
          enviados.push({ nome: a.name, drive: true, caminho: '' });
        }
        await doc.set({ ...p, arquivos: enviados });
      },
      link: a => cofre.ref(a.caminho).getDownloadURL(),
      mensagens: (id, cb, erro) => db.collection(`pedidos/${id}/mensagens`).orderBy('em').onSnapshot(s => cb(s.docs.map(d => d.data())), erro),
      enviar(id, texto, de) {
        const p = db.doc('pedidos/' + id), lote = db.batch();
        lote.set(p.collection('mensagens').doc(), { texto, de, em: Date.now() });
        lote.update(p, { [de === 'dono' ? 'novaDoDono' : 'novaDoCliente']: true });
        return lote.commit();
      },
      entregar: (id, linkEntrega) => db.doc('pedidos/' + id).update({ linkEntrega }),
      lida: (id, campo) => db.doc('pedidos/' + id).update({ [campo]: false }),
      ouvir(u, cb, erro) {
        const col = db.collection('pedidos');
        const q = this.admin(u) ? col : col.where('uid', '==', u.uid);
        return q.onSnapshot(s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))), erro);
      },
      ouvirUsuarios: (cb, erro) => db.collection('clientes_site').onSnapshot(s => cb(s.docs.map(d => d.data())), erro)
    };
  }
  const ler = (k, v) => { try { return JSON.parse(localStorage.getItem(k)) ?? v; } catch { return v; } };
  const gravar = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  let avisar = () => {}, redesenhar = () => {};
  // arquivos da demonstração ficam no IndexedDB do navegador
  const arquivo = (modo, acao) => new Promise((ok, falha) => {
    const abrir = indexedDB.open('dv', 1);
    abrir.onupgradeneeded = () => abrir.result.createObjectStore('a');
    abrir.onerror = () => falha(abrir.error);
    abrir.onsuccess = () => {
      const t = abrir.result.transaction('a', modo), r = acao(t.objectStore('a'));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => falha(t.error);
    };
  });
  return {
    demo: true,
    usuario: () => ler('dv_user', null),
    async entrar(comoAdmin) {
      const u = comoAdmin ? { uid: 'admin', displayName: 'Você (dono)', email: ADMIN_EMAIL }
                          : { uid: 'cliente', displayName: 'Cliente teste', email: 'cliente@gmail.com' };
      gravar('dv_user', u); avisar(u); return u;
    },
    async sair() { localStorage.removeItem('dv_user'); avisar(null); },
    admin: u => u.uid === 'admin',
    aoMudarUsuario(cb) { avisar = cb; cb(this.usuario()); },
    async criar(p, arquivos = []) {
      const id = String(Date.now()), enviados = [];
      for (const [i, a] of arquivos.entries()) {
        const caminho = `${id}/${i}`;
        await arquivo('readwrite', s => s.put(a, caminho));
        enviados.push({ nome: a.name, caminho });
      }
      gravar('dv_pedidos', [...ler('dv_pedidos', []), { ...p, id, arquivos: enviados }]);
    },
    link: async a => URL.createObjectURL(await arquivo('readonly', s => s.get(a.caminho))),
    mensagens(id, cb) {
      const ver = () => cb(ler('dv_msg_' + id, []));
      addEventListener('storage', ver); addEventListener('dv_msg', ver); ver();
      return () => { removeEventListener('storage', ver); removeEventListener('dv_msg', ver); };
    },
    async enviar(id, texto, de) { gravar('dv_msg_' + id, [...ler('dv_msg_' + id, []), { texto, de, em: Date.now() }]); dispatchEvent(new Event('dv_msg')); },
    async lida() {},
    async entregar(id, linkEntrega) { gravar('dv_pedidos', ler('dv_pedidos', []).map(p => p.id === id ? { ...p, linkEntrega } : p)); redesenhar(); },
    ouvir(u, cb) {
      redesenhar = () => cb(ler('dv_pedidos', []).filter(p => this.admin(u) || p.uid === u.uid));
      addEventListener('storage', redesenhar); redesenhar();
      return () => { removeEventListener('storage', redesenhar); redesenhar = () => {}; };
    },
    ouvirUsuarios(cb) { cb([{ nome: 'Cliente teste', email: 'cliente@gmail.com', ultimo: Date.now() }]); return () => {}; }
  };
})();
