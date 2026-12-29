const STATUS = { na_fila: 'Na fila', aberto: 'Recebido e aberto', andamento: 'Em andamento', espera: 'Em espera', finalizado: 'Finalizado' };
const PASSOS = ['na_fila', 'aberto', 'andamento', 'finalizado'];
const main = document.querySelector('main'), sair = document.querySelector('#sair'), aviso = document.querySelector('#aviso');
let parar = [];
// cada conversa é montada uma vez só: redesenhar os cartões não apaga o que se digita
const conversas = new Map();
const entregas = new Map();
let aba = 'abertos';
const seguro = url => /^https:\/\/\S+$/i.test(url || '');
// o dono cola aqui o link de download; o cliente vê na aba Finalizados
function entrega(p) {
  let f = entregas.get(p.id);
  if (!f) {
    f = el('form', '', 'entrega');
    const campo = el('input', '', '', f);
    campo.type = 'url'; campo.placeholder = 'Link do projeto pronto (https://)'; campo.setAttribute('aria-label', 'Link do projeto pronto');
    campo.value = p.linkEntrega || '';
    const botao = el('button', 'Salvar link', '', f);
    campo.oninput = () => botao.textContent = 'Salvar link';
    f.onsubmit = e => {
      e.preventDefault();
      const url = campo.value.trim();
      if (url && !seguro(url)) return erro(new Error('o link precisa começar com https://'));
      Dados.entregar(p.id, url).then(() => botao.textContent = 'Link salvo').catch(erro);
    };
    entregas.set(p.id, f);
  }
  return f;
}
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
  // a situação é só para visualizar: quem muda é o aplicativo
  el('div', 'Situação: ' + (STATUS[p.status] || p.status), '', c);
  if (!admin) {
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
  if (admin) c.append(entrega(p));
  else if (p.status === 'finalizado') {
    el('p', 'Seu projeto foi finalizado!', 'pronto', c);
    if (seguro(p.linkEntrega)) {
      const a = el('a', 'Baixar meu projeto', 'anexo', c);
      a.href = p.linkEntrega; a.target = '_blank'; a.rel = 'noopener';
    } else el('p', 'O link para baixar aparece aqui em breve.', '', c);
  }
  c.append(conversa(p, admin));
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
    } });
  }, erro));
  parar.push(Dados.ouvirUsuarios(lista => {
    pessoas.replaceChildren();
    el('h2', `Quem já fez login (${lista.length})`, '', pessoas);
    lista.forEach(x => el('li', `${x.nome} | ${x.email} | ${data(x.ultimo)}`, '', pessoas));
  }, erro));
}

Dados.aoMudarUsuario(u => {
  parar.forEach(f => f()); parar = []; conversas.clear(); entregas.clear(); aba = 'abertos';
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
      const mostrar = () => redesenhar(area, () => {
        if (!lista.length) return el('p', 'Você ainda não tem pedidos. Faça um orçamento no site e toque em "Salvar e acompanhar".', '', area);
        const prontos = lista.filter(p => p.status === 'finalizado');
        const abas = el('div', '', 'abas', area);
        const botao = (chave, texto) => {
          const b = el('button', texto, '', abas);
          b.setAttribute('aria-pressed', aba === chave);
          b.onclick = () => { aba = chave; mostrar(); };
        };
        botao('abertos', `Em andamento (${lista.length - prontos.length})`);
        botao('prontos', `Finalizados (${prontos.length})`);
        if (prontos.length && aba === 'abertos') el('p', 'Você tem projeto finalizado. Abra a aba Finalizados para baixar.', 'pronto', area);
        lista.filter(p => (p.status === 'finalizado') === (aba === 'prontos'))
          .sort((a, b) => b.criado - a.criado).forEach(p => cartao(p, false, area));
      });
      mostrar();
    }, erro));
  }
});
sair.onclick = () => Dados.sair();
