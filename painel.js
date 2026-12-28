const STATUS = { na_fila: 'Na fila', aberto: 'Recebido e aberto', andamento: 'Em andamento', espera: 'Em espera', finalizado: 'Finalizado' };
const PASSOS = ['na_fila', 'aberto', 'andamento', 'finalizado'];
const main = document.querySelector('main'), sair = document.querySelector('#sair'), aviso = document.querySelector('#aviso');
let parar = () => {};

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

function cartao(p, pai) {
  const c = el('article', '', 'cartao', pai);
  el('strong', p.nome || 'Sem nome', '', c);
  el('div', data(p.criado), '', c);
  el('div', 'Situação: ' + (STATUS[p.status] || STATUS.na_fila), '', c);
  const barra = el('div', '', 'passos', c);
  const atual = PASSOS.indexOf(p.status === 'espera' ? 'andamento' : p.status);
  PASSOS.forEach((s, i) => el('span', STATUS[s], i <= atual ? 'feito' : '', barra));
  const det = el('details', '', '', c);
  el('summary', 'Ver orçamento', '', det);
  el('pre', p.resumo, '', det);
  for (const a of p.arquivos || []) {
    const link = el('a', 'Baixar ' + a.nome, 'anexo', det);
    link.download = a.nome;
    Dados.link(a).then(url => link.href = url).catch(() => link.textContent = a.nome + ' (indisponível)');
  }
}

Dados.aoMudarUsuario(u => {
  parar(); parar = () => {};
  main.replaceChildren();
  aviso.hidden = true;
  sair.hidden = !u;
  document.querySelector('#quem').textContent = u ? u.displayName : '';
  if (!u) {
    const box = el('div', '', 'entrar', main);
    el('h1', 'Acompanhe seu pedido', '', box);
    el('button', 'Entrar com Google', '', box).onclick = () => Dados.entrar().catch(erro);
    return;
  }
  el('h1', 'Meus pedidos', '', main);
  const area = el('div', '', '', main);
  parar = Dados.ouvir(u, lista => {
    area.replaceChildren();
    if (!lista.length) el('p', 'Você ainda não tem pedidos. Faça um orçamento no site e toque em "Salvar e acompanhar".', '', area);
    lista.sort((a, b) => b.criado - a.criado).forEach(p => cartao(p, area));
  }, erro);
});
sair.onclick = () => Dados.sair();
