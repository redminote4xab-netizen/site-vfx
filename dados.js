// Camada de dados do cliente. A administração é feita só pelo programa.
const Dados = (() => {
  firebase.initializeApp(FIREBASE_CONFIG);
  const auth = firebase.auth(), db = firebase.firestore(), cofre = firebase.storage();
  return {
    entrar: () => auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()).then(r => r.user),
    sair: () => auth.signOut(),
    usuario: () => auth.currentUser,
    // ATENÇÃO: a coleção "usuarios" é das licenças do programa. O site usa "clientes_site".
    aoMudarUsuario: cb => auth.onAuthStateChanged(u => {
      if (u) db.doc('clientes_site/' + u.uid).set({ nome: u.displayName, email: u.email, ultimo: Date.now() }).catch(console.error);
      cb(u);
    }),
    async criar(p, arquivos = []) {
      const doc = db.collection('pedidos').doc(), enviados = [];
      for (const [i, a] of arquivos.entries()) {
        const caminho = `pedidos/${p.uid}/${doc.id}/${i}-${a.name}`;
        await cofre.ref(caminho).put(a, { contentDisposition: 'attachment' });
        enviados.push({ nome: a.name, caminho });
      }
      await doc.set({ ...p, arquivos: enviados });
    },
    link: a => cofre.ref(a.caminho).getDownloadURL(),
    // cada cliente só enxerga os próprios pedidos
    ouvir: (u, cb, erro) => db.collection('pedidos').where('uid', '==', u.uid)
      .onSnapshot(s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))), erro)
  };
})();
