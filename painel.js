const STATUS = { na_fila: 'Na fila', aberto: 'Recebido e aberto', andamento: 'Em andamento', espera: 'Em espera', finalizado: 'Finalizado' };
const PASSOS = ['na_fila', 'aberto', 'andamento', 'finalizado'];
const main = document.querySelector('main'), sair = document.querySelector('#sair'), aviso = document.querySelector('#aviso');
let parar = [];
// cada conversa é montada uma vez só: redesenhar os cartões não apaga o que se digita
const conversas = new Map();
function conversa(p, admin) {
  let c = conversas.get(p.id);
  const campoNova = admin ? 'novaDoCliente' : 'novaDoDono';
  if (!c) {
    const det = el('details', '', 'chat'), titulo = el('summary', '', '', det), lista = el('div', '', 'mensagens', det);
    const form = el('form', '', '', det), campo = el('input', '', '', form);
    campo.maxLength = 2000; campo.placeholder = 'Escreva a mensagem'; campo.setAttribute('aria-label', 'Mensagem');
    el('button', 'Enviar', '', form);
    c = { det, titulo, campo, ouvindo: false, nova: false };
    const ler = () => { if (det.open && c.nova) Dados.lida(p.id, campoNova).catch(erro); };
    c.ler = ler;
    det.ontoggle = () => {
      ler();
      if (!det.open || c.ouvindo) return;
      c.ouvindo = true;
      parar.push(Dados.mensagens(p.id, ms => {
        lista.replaceChildren();
        ms.forEach(m => el('p', m.texto, (m.de === 'dono') === admin ? 'minha' : '', lista));
        lista.scrollTop = lista.scrollHeight;
      }, erro));
    };
    form.onsubmit = e => {
      e.preventDefault();
      const texto = campo.value.trim();
      if (!texto) return;
      campo.value = '';
      Dados.enviar(p.id, texto, admin ? 'dono' : 'cliente').catch(x => { campo.value = texto; erro(x); });
    };
    conversas.set(p.id, c);
  }
  c.nova = !!p[campoNova];
  c.titulo.textContent = (admin ? 'Conversar com o cliente' : 'Conversar com a Delta VFX') + (c.nova ? ' (nova mensagem)' : '');
  c.ler();
  return c.det;
}
// guarda onde estava o cursor antes de redesenhar os cartões
function redesenhar(area, montar) {
  const foco = document.activeElement;
  area.replaceChildren();
  montar();
  if (foco?.isConnected) foco.focus();
}

// sempre textContent: o que o cliente digita nunca vira HTML
function el(tag, texto, classe, pai) {
  const e = document.createElement(tag);
  if (texto) e.textContent = texto;
  if (classe) e.className = classe;
  pai?.append(e);
  return e;
}
const erro = e => { aviso.hidden = false; aviso.textContent = 'Não foi possível concluir: ' + e.message; };
const data = ms => new Date(ms).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

function cartao(p, admin, pai) {
  const c = el('article', '', 'cartao', pai);
  el('strong', p.nome || 'Sem nome', '', c);
  if (p.servico) el('div', p.servico, '', c);
  el('div', `${admin ? p.email + ' | ' : ''}${data(p.criado)}`, '', c);
  if (!admin) {
    el('div', 'Situação: ' + STATUS[p.status], '', c);
    const barra = el('div', '', 'passos', c);
    const atual = PASSOS.indexOf(p.status === 'espera' ? 'andamento' : p.status);
    PASSOS.forEach((s, i) => el('span', STATUS[s], i <= atual ? 'feito' : '', barra));
  }
  const det = el('details', '', '', c);
  el('summary', 'Ver orçamento', '', det);
  el('pre', p.resumo, '', det);
  for (const a of p.arquivos || []) {
    // arquivos no Drive são apagados depois de baixados: mostra só o nome
    if (a.drive) { el('span', 'Arquivo enviado: ' + a.nome, 'anexo', det); continue; }
    const link = el('a', 'Baixar ' + a.nome, 'anexo', det);
    link.download = a.nome;
    Dados.link(a).then(url => link.href = url).catch(() => link.textContent = a.nome + ' (indisponível)');
  }
  c.append(conversa(p, admin));
  if (!admin) return;
  // abrir o orçamento avisa o cliente que você recebeu
  det.addEventListener('toggle', () => { if (det.open && p.status === 'na_fila') Dados.mudar(p.id, 'aberto').catch(erro); });
  const sel = el('select', '', '', c);
  sel.setAttribute('aria-label', 'Mudar situação');
  Object.entries(STATUS).forEach(([v, t]) => sel.add(new Option(t, v, false, v === p.status)));
  sel.onchange = () => Dados.mudar(p.id, sel.value).catch(erro);
  c.draggable = true;
  c.ondragstart = e => e.dataTransfer.setData('text', p.id);
}

function painelAdmin(u) {
  el('h1', 'Quadro de pedidos', '', main);
  const quadro = el('div', '', 'quadro', main), pessoas = el('ul', '', '', main);
  parar.push(Dados.ouvir(u, lista => {
    redesenhar(quadro, () => { for (const [status, titulo] of Object.entries(STATUS)) {
      const itens = lista.filter(p => p.status === status).sort((a, b) => a.criado - b.criado);
      const col = el('section', '', 'coluna', quadro);
      el('h2', `${titulo} (${itens.length})`, '', col);
      itens.forEach(p => cartao(p, true, col));
      col.ondragover = e => { e.preventDefault(); col.classList.add('alvo'); };
      col.ondragleave = () => col.classList.remove('alvo');
      col.ondrop = e => { e.preventDefault(); Dados.mudar(e.dataTransfer.getData('text'), status).catch(erro); };
    } });
  }, erro));
  parar.push(Dados.ouvirUsuarios(lista => {
    pessoas.replaceChildren();
    el('h2', `Quem já fez login (${lista.length})`, '', pessoas);
    lista.forEach(x => el('li', `${x.nome} | ${x.email} | ${data(x.ultimo)}`, '', pessoas));
  }, erro));
}

Dados.aoMudarUsuario(u => {
  parar.forEach(f => f()); parar = []; conversas.clear();
  main.replaceChildren();
  sair.hidden = !u;
  document.querySelector('#quem').textContent = u ? u.displayName : '';
  if (Dados.demo) { aviso.hidden = false; aviso.textContent = 'Demonstração: os dados ficam só neste navegador. Configure o config.js para funcionar de verdade.'; }
  if (!u) {
    const box = el('div', '', 'entrar', main);
    el('h1', 'Acompanhe seu pedido', '', box);
    const botao = (t, admin) => el('button', t, '', box).onclick = () => Dados.entrar(admin).catch(erro);
    if (Dados.demo) { botao('Entrar como cliente (teste)', false); botao('Entrar como dono (teste)', true); }
    else botao('Entrar com Google', false);
  } else if (Dados.admin(u)) painelAdmin(u);
  else {
    el('h1', 'Meus pedidos', '', main);
    const area = el('div', '', '', main);
    parar.push(Dados.ouvir(u, lista => {
      redesenhar(area, () => {
      if (!lista.length) el('p', 'Você ainda não tem pedidos. Faça um orçamento no site e toque em "Salvar e acompanhar".', '', area);
      lista.sort((a, b) => b.criado - a.criado).forEach(p => cartao(p, false, area));
      });
    }, erro));
  }
});
sair.onclick = () => Dados.sair();
