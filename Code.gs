// Delta VFX: recebe os arquivos do site e guarda no seu Google Drive.
// Cole em script.google.com. Ver LEIA-ME.txt.
const RAIZ = 'Delta VFX - Clientes';
const API_KEY = 'AIzaSyC3ZDlMIGAk16oICVyNAIDaqjSbErzDTH8'; // a mesma do config.js
const DONO = 'arlisson.batista.ab@gmail.com'; // o mesmo das regras
const TIPOS = /\.(jpe?g|png|webp|gif|heic|pdf|txt|csv|dwg|dxf|kml|kmz|zip)$/i;
const MAXIMO = 20 * 1024 * 1024;

function doPost(e) {
  try {
    const p = JSON.parse(e.postData.contents);
    const acao = { enviar, listar, baixar, apagar }[p.acao];
    if (!acao) throw new Error('Ação inválida');
    return responder({ ok: true, dados: acao(p) });
  } catch (erro) {
    return responder({ ok: false, erro: erro.message });
  }
}

const responder = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const limpar = t => String(t || '').replace(/[\\\/:*?"<>|\x00-\x1f]/g, ' ').trim().slice(0, 100);

// ---- site: só quem entrou com o Google pode enviar ----
function conferirLogin(idToken) {
  const r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + API_KEY,
    { method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken }), muteHttpExceptions: true });
  const u = r.getResponseCode() === 200 && JSON.parse(r.getContentText()).users;
  if (!u || !u[0].email) throw new Error('Entre com o Google novamente');
  return u[0];
}

function pasta(pai, nome) {
  const achadas = pai.getFoldersByName(nome);
  return achadas.hasNext() ? achadas.next() : pai.createFolder(nome);
}

function raiz() { return pasta(DriveApp.getRootFolder(), RAIZ); }

function enviar(p) {
  const u = conferirLogin(p.idToken);
  const nome = limpar(p.nomeArquivo);
  if (!TIPOS.test(nome)) throw new Error('Tipo de arquivo não aceito');
  const bytes = Utilities.base64Decode(p.conteudo);
  if (bytes.length > MAXIMO) throw new Error('Arquivo passa de 20 MB');

  const trava = LockService.getScriptLock(); // evita criar duas pastas iguais
  trava.waitLock(30000);
  try {
    // limite contra abuso: 30 arquivos por conta a cada 6 horas
    const cache = CacheService.getScriptCache(), n = Number(cache.get(u.localId) || 0);
    if (n >= 30) throw new Error('Limite de envios atingido. Tente mais tarde.');
    cache.put(u.localId, String(n + 1), 21600);

    const cliente = pasta(raiz(), (limpar(p.cliente) || 'Sem nome') + ' (' + u.email + ')');
    const arquivo = cliente.createFile(Utilities.newBlob(bytes, 'application/octet-stream', nome));
    return { id: arquivo.getId() };
  } finally {
    trava.releaseLock();
  }
}

// ---- programa ADM: só com o login do dono ----
function conferirDono(idToken) {
  const u = conferirLogin(idToken);
  if (u.email !== DONO || !u.emailVerified) throw new Error('Só o dono pode fazer isso');
}

// só deixa mexer em arquivos que estão dentro da pasta dos clientes
function arquivoDoCliente(id) {
  const arquivo = DriveApp.getFileById(id), pais = arquivo.getParents();
  if (pais.hasNext()) {
    const avos = pais.next().getParents();
    if (avos.hasNext() && avos.next().getId() === raiz().getId()) return arquivo;
  }
  throw new Error('Arquivo fora da pasta dos clientes');
}

function listar(p) {
  conferirDono(p.idToken);
  const lista = [], pastas = raiz().getFolders();
  while (pastas.hasNext()) {
    const cliente = pastas.next(), arquivos = cliente.getFiles();
    while (arquivos.hasNext()) {
      const a = arquivos.next();
      lista.push({ id: a.getId(), nome: a.getName(), cliente: cliente.getName() });
    }
  }
  return lista;
}

function baixar(p) {
  conferirDono(p.idToken);
  const bytes = arquivoDoCliente(p.id).getBlob().getBytes();
  const md5 = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, bytes)
    .map(b => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');
  return { conteudo: Utilities.base64Encode(bytes), md5 };
}

// apaga de vez (a lixeira continuaria ocupando espaço)
function apagar(p) {
  conferirDono(p.idToken);
  arquivoDoCliente(p.id);
  Drive.Files.remove(p.id);
  return true;
}

// rode uma vez no editor para autorizar o script
function autorizar() {
  raiz();
  UrlFetchApp.fetch('https://www.google.com');
}
