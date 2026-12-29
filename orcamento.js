// ===== Ajuste aqui =====
const PRECO_POR_LOTE = 10;          // R$ por lote
const PRECO_PLANTA = 25;            // R$ por lote
const PRECO_MEMORIAL = 25;          // R$ por lote
const WHATSAPP = '5593984236665';   // seu número com DDD

// tipo: auto, nenhuma, fundo (1 da frente ao fundo), lado (1 de lado a lado), duas, cruz
function calcular({ area, frente, fundo, lote, largura, tipo, reserva, lotes }) {
  frente = frente || Math.sqrt(area);                 // sem medidas: terreno quadrado
  fundo = fundo || area / frente;
  let aoFundo = { fundo: 1, duas: 2, cruz: 1 }[tipo] || 0;
  const aoLado = tipo === 'lado' || tipo === 'cruz' ? 1 : 0;
  if (tipo === 'auto') aoFundo = Math.max(1, Math.round(frente / (2 * Math.sqrt(lote * 2) + largura)));
  // o cruzamento é descontado uma vez só
  const areaRuas = largura * (aoFundo * fundo + aoLado * frente) - aoFundo * aoLado * largura * largura;
  const cabeRua = aoFundo * largura < frente && aoLado * largura < fundo;
  const areaReserva = area * reserva / 100;
  const sobra = cabeRua ? area - areaRuas - areaReserva : 0;
  const cabem = Math.max(0, Math.floor(sobra / lote + 1e-9));
  const total = lotes ?? cabem;
  return { frente, fundo, aoFundo, aoLado, areaRuas, areaReserva, sobra, cabem, total, valor: total * PRECO_POR_LOTE };
}

// "1, 4, 7-10" vira [1,4,7,8,9,10]; devolve null se houver número inválido
function lerLotes(texto, max) {
  const nums = new Set();
  for (const parte of texto.split(/[,;]/).map(p => p.trim()).filter(Boolean)) {
    const m = parte.match(/^(\d+)(?:\s*(?:-|a)\s*(\d+))?$/);
    if (!m) return null;
    const de = +m[1], ate = +(m[2] || m[1]);
    if (de < 1 || ate < de || ate > max) return null;
    for (let i = de; i <= ate; i++) nums.add(i);
  }
  return nums.size ? [...nums].sort((a, b) => a - b) : null;
}

// desenho em escala mostrando por onde as ruas passam
function croqui({ frente, fundo, aoFundo, aoLado }, largura) {
  const ret = (x, y, w, h, cor) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${cor}"/>`;
  let s = ret(0, 0, frente, fundo, '#1d5c38');
  for (let i = 1; i <= aoFundo; i++) s += ret(frente * i / (aoFundo + 1) - largura / 2, 0, largura, fundo, '#9aa3a0');
  if (aoLado) s += ret(0, fundo / 2 - largura / 2, frente, largura, '#9aa3a0');
  return `<svg viewBox="0 0 ${frente} ${fundo}" role="img" aria-label="Croqui das ruas">${s}</svg>`;
}

if (typeof document !== 'undefined') {
  const modal = document.querySelector('#orcamento'), form = modal.querySelector('form');
  const saida = modal.querySelector('output'), enviar = modal.querySelector('.enviar');
  const num = n => Math.round(n).toLocaleString('pt-BR');
  const salvar = modal.querySelector('.salvar');
  let resumo = '';

  // junta os três campos e identifica cada arquivo pelo tipo
  const anexos = () => (form.elements.servico.value === 'loteamento'
    ? [['rascunho', 'Rascunho'], ['digital', 'Arquivo digital'], ['fotos', 'Foto']]
    : [['material', 'Material']]).flatMap(([campo, tipo]) =>
    [...form.elements[campo].files].map(a => new File([a], `${tipo} - ${a.name}`, { type: a.type })));

  const nomeServico = () => form.elements.servico.selectedOptions[0].text;

  // serviços sem cálculo automático: junta os detalhes e o valor é combinado depois
  function sobConsulta(f) {
    const geo = f.servico.value === 'georreferenciamento';
    const descricao = f.descricao.value.trim(), prazo = f.prazo.value.trim(), link = f.link.value.trim();
    enviar.disabled = salvar.disabled = !descricao;
    saida.textContent = nomeServico();
    saida.insertAdjacentHTML('beforeend', '<b>Sob consulta</b>' + (descricao
      ? 'Envie o pedido e eu respondo com o valor.' : 'Descreva o que você precisa para enviar o pedido.'));
    resumo = [`Olá! Sou ${f.nome.value.trim()} e quero um orçamento.`, `Serviço: ${nomeServico()}`,
      `Cidade: ${f.cidade.value.trim() || 'não informada'}`,
      geo && `Tipo de imóvel: ${f.imovel.value}`,
      geo && `Área aproximada: ${f.areaGeo.value.trim() || 'não informada'}`,
      `Detalhes: ${descricao}`, prazo && `Prazo desejado: ${prazo}`, link && `Link: ${link}`,
      anexos().length && `Arquivos: ${anexos().map(a => a.name).join(', ')}`].filter(Boolean).join('\n');
  }

  function atualizar() {
    const f = form.elements;
    const servico = f.servico.value, loteamento = servico === 'loteamento';
    modal.querySelectorAll('.grupo').forEach(g => g.hidden = !(g.dataset.para === servico ||
      (g.dataset.para === 'outros' && !loteamento)));
    modal.querySelector('.nota').hidden = !loteamento;
    if (!loteamento) return sobConsulta(f);
    f.lotes.disabled = f.naoSeiLotes.checked;
    const frente = f.frente.valueAsNumber || 0, fundo = f.fundo.valueAsNumber || 0;
    const medidas = frente > 0 && fundo > 0;
    f.area.disabled = f.unidade.disabled = medidas;    // medidas preenchidas mandam na área
    const area = medidas ? frente * fundo : f.area.valueAsNumber * f.unidade.value;
    const lote = f.lote.valueAsNumber, largura = f.largura.valueAsNumber, tipo = f.tipo.value;
    const reserva = f.reserva.valueAsNumber;
    const lotes = f.lotes.disabled ? null : f.lotes.valueAsNumber;
    const querDocs = f.planta.checked || f.memorial.checked;
    f.escopo.disabled = !querDocs;
    f.quais.disabled = !querDocs || f.escopo.value !== 'alguns';
    enviar.disabled = salvar.disabled = true;
    const invalido = !(area > 0 && lote > 0 && largura > 0 && reserva >= 0 && reserva < 100) ||
      (frente > 0) !== (fundo > 0) ||
      (lotes !== null && !(lotes >= 1 && Number.isInteger(lotes)));
    if (invalido) { saida.textContent = 'Informe o tamanho da área (ou frente e fundo) e o valor aparece aqui.'; return; }

    const r = calcular({ area, frente: medidas && frente, fundo: medidas && fundo, lote, largura, tipo, reserva, lotes });
    if (r.cabem === 0) { saida.textContent = 'Com essas medidas não cabe nenhum lote. Revise a área, o lote ou as ruas.'; return; }
    const pedido = r.total;
    if (r.total > r.cabem) { r.total = r.cabem; r.valor = r.cabem * PRECO_POR_LOTE; }

    const reais = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const escolhidos = f.quais.disabled ? null : lerLotes(f.quais.value, r.total);
    const aviso = !f.quais.disabled && !escolhidos;   // falta informar quais lotes
    const qtd = !querDocs || aviso ? 0 : escolhidos ? escolhidos.length : r.total;
    const itens = [`Loteamento (${num(r.total)} lotes): ${reais(r.valor)}`];
    if (f.planta.checked && qtd) itens.push(`Plantas (${num(qtd)}): ${reais(qtd * PRECO_PLANTA)}`);
    if (f.memorial.checked && qtd) itens.push(`Memoriais (${num(qtd)}): ${reais(qtd * PRECO_MEMORIAL)}`);
    const valor = reais(r.valor + qtd * ((f.planta.checked ? PRECO_PLANTA : 0) + (f.memorial.checked ? PRECO_MEMORIAL : 0)));
    const ruas = r.aoFundo + r.aoLado;
    saida.innerHTML = (pedido > r.cabem ? `${num(pedido)} lotes não cabem. Valor para o máximo possível:` : 'Seu orçamento estimado:') + `<b>${valor}</b>${itens.join('<br>')}<br>` +
      (aviso ? `<strong>Informe lotes de 1 a ${num(r.total)} para somar plantas e memoriais.</strong><br>` : '') +
      `${num(r.total)} lotes de ${num(lote)} m²<br>
      Terreno: ${num(area)} m²<br>${ruas} rua(s) de ${largura} m: menos ${num(r.areaRuas)} m²<br>
      Áreas verdes e públicas: menos ${num(r.areaReserva)} m²<br>Sobra para lotes: ${num(r.sobra)} m²` +
      (lotes !== null ? `<br>Na área cabem até ${num(r.cabem)} lotes` : '') + croqui(r, largura);
    resumo = `Olá! Sou ${f.nome.value.trim()} e quero um orçamento.\nServiço: Loteamento\nCidade: ${f.cidade.value.trim() || 'não informada'}\n` +
      `Área: ${num(area)} m²${medidas ? ` (${frente} x ${fundo} m)` : ''}\nRelevo: ${f.relevo.value}\nJá tem topografia: ${f.topo.value}\n` +
      `Lotes: ${r.total} de ${num(lote)} m²\nRuas: ${ruas} de ${largura} m\nÁreas verdes e públicas: ${reserva}%\n${itens.join('\n')}${escolhidos ? `\nLotes escolhidos: ${escolhidos.join(', ')}` : ''}\nValor estimado: ${valor}` +
      (anexos().length ? `\nArquivos: ${anexos().map(a => a.name).join(', ')}` : '');
    enviar.disabled = salvar.disabled = aviso;
  }

  document.querySelectorAll('a[href="#contato"], .pedir').forEach(el =>
    el.addEventListener('click', e => { e.preventDefault(); if (el.dataset.servico) { form.elements.servico.value = el.dataset.servico; atualizar(); } modal.showModal(); document.body.style.overflow = 'hidden'; }));
  modal.addEventListener('close', () => document.body.style.overflow = '');
  modal.querySelector('.fechar').onclick = () => modal.close();
  form.addEventListener('input', atualizar);
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!enviar.disabled) window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(resumo)}`, '_blank');
  });
  salvar.onclick = async () => {
    if (!form.elements.nome.value.trim()) { form.elements.nome.focus(); form.elements.nome.reportValidity(); return; }
    const arquivos = anexos();
    const ruim = arquivos.find(a => a.size > 20 * 1024 * 1024 || !/\.(jpe?g|png|webp|gif|heic|pdf|txt|csv|dwg|dxf|kml|kmz|zip)$/i.test(a.name));
    if (arquivos.length > 10 || ruim) { alert(ruim ? `"${ruim.name}" passa de 20 MB ou não é um tipo aceito.` : 'Envie no máximo 10 arquivos.'); return; }
    salvar.disabled = true;
    salvar.textContent = 'Enviando...';
    try {
      const u = Dados.usuario() || await Dados.entrar(false);
      await Dados.criar({ uid: u.uid, email: u.email, nome: form.elements.nome.value.trim(), servico: nomeServico(), resumo, status: 'na_fila', criado: Date.now() }, arquivos);
      location.href = 'painel.html';
    } catch (e) { salvar.disabled = false; salvar.textContent = 'Salvar e acompanhar meu pedido'; alert('Não foi possível salvar: ' + e.message); }
  };
  atualizar();
}
if (typeof module !== 'undefined') module.exports = { calcular, lerLotes };
