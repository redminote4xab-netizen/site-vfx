// monta a seção de preços de sites a partir do precos.js
(() => {
  const raiz = document.querySelector('#sites .lista');
  const no = (tag, texto, pai) => { const e = pai.appendChild(document.createElement(tag)); e.textContent = texto; return e; };
  const valor = ([, v, minimo]) => v === null ? 'Sob consulta' : (minimo ? 'A partir de ' : '') + v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const itens = (textos, pai) => { const u = no('ul', '', pai); textos.forEach(t => no('li', t, u)); };
  const abrir = titulo => { const d = no('details', '', raiz); no('summary', titulo, d); return d; };
  CATALOGO.site.grupos.forEach((g, i) => {
    const d = abrir(g.titulo); d.open = i === 0;
    no('p', g.descricao, d);
    const t = no('table', '', d);
    g.itens.forEach(item => { const l = no('tr', '', t); no('td', item[0], l); no('td', valor(item), l); });
    if (g.inclui.length) { no('h3', 'O que está incluído, conforme o projeto', d); itens(g.inclui, d); }
  });
  no('h3', 'Entenda como funciona', raiz);
  CATALOGO.site.info.forEach(([titulo, textos]) => itens(textos, abrir(titulo)));
})();
