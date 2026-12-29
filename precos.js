// ===== Tabela de preços: para mudar um valor, mude só aqui =====
// Cada item é [nome, preço]. Preço null = "sob consulta". Um "true" no fim = "a partir de".
const CATALOGO = {
  vfx: {
    inicial: true,   // todos os valores de VFX e 3D são preços iniciais
    rotuloDuracao: 'VFX: duração final do vídeo',
    duracoes: [['Até 10 segundos', 600], ['Até 20 segundos', 900], ['Até 30 segundos', 1200], ['Até 45 segundos', 1600],
      ['Até 1 minuto', 2000], ['Até 2 minutos', 3500], ['Acima de 2 minutos', null]],
    grupos: [
      { titulo: 'Animação e produção 3D (informe a quantidade)', itens: [
        ['Animação 3D simples (até 10 segundos)', 500], ['Animação 3D simples (até 30 segundos)', 1000],
        ['Animação 3D simples (até 1 minuto)', 1800], ['Modelagem 3D de objeto simples', 250],
        ['Modelagem 3D de objeto intermediário', 500], ['Modelagem 3D complexa', 900], ['Modelagem de veículo', 1000],
        ['Animação de produto 3D', 800, true], ['Animação 3D publicitária', 1500, true], ['Cenário 3D completo', 800, true]] },
      { titulo: 'VFX avançado e cinematográfico (informe a quantidade)', itens: [
        ['Explosões e destruição digital', 500], ['Fumaça, fogo e partículas', 350], ['Substituição de cenário (CGI)', 600],
        ['Integração de personagem 3D', 800], ['Criação de ambiente digital', 700],
        ['Efeitos cinematográficos complexos', null], ['Comercial com CGI e VFX', 2000, true]] }],
    inclui: ['Composição e integração de efeitos visuais', 'Remoção ou inserção de elementos', 'Tracking e matchmoving',
      'Integração de objetos 3D em filmagens reais', 'Iluminação e sombras digitais', 'Correção de cores e finalização'],
    nota: 'Os preços de VFX e 3D dependem da quantidade de elementos, modelagem, simulações, tracking, renderização e tempo de produção.'
  },
  video: {
    rotuloDuracao: 'Duração final do vídeo',
    duracoes: [['Até 10 segundos', 60], ['Até 20 segundos', 80], ['Até 30 segundos', 100], ['Até 45 segundos', 130],
      ['Até 1 minuto', 150], ['Até 2 minutos', 200], ['Até 3 minutos', 250], ['Até 5 minutos', 400],
      ['Até 10 minutos', 650], ['Acima de 10 minutos', null]],
    adicionais: [['Corte de vídeo simples', 30], ['Remoção de trechos e erros', 30], ['Estabilização de vídeo', 40],
      ['Redução de ruído de imagem', 40], ['Melhoria de iluminação', 35], ['Correção de cores profissional', 70],
      ['Ajuste e sincronização de áudio', 40], ['Legendas simples', 40], ['Legendas animadas', 80],
      ['Transições personalizadas', 50], ['Remoção de fundo simples', 60], ['Conversão e adaptação de formatos', 25]],
    inclui: ['Cortes e montagem de cenas', 'Organização e sincronização de vídeos', 'Ajustes de brilho, contraste e saturação',
      'Correção básica de cores', 'Inserção de músicas e efeitos sonoros', 'Textos, títulos e transições', 'Exportação em alta qualidade'],
    nota: 'Os adicionais são cobrados por vídeo, conforme a quantidade e a complexidade.'
  },
  imagem: {
    grupos: [{ titulo: 'Informe a quantidade de cada serviço', itens: [
      ['Ajuste de brilho, contraste e cor', 20], ['Tratamento básico de fotografia', 30], ['Tratamento profissional de fotografia', 50],
      ['Retoque de pele e imperfeições', 40], ['Remoção de objetos da imagem', 40], ['Remoção ou troca de fundo', 50],
      ['Recorte profissional de objetos', 30], ['Montagem de imagens simples', 70], ['Manipulação digital avançada', 120],
      ['Restauração de fotografia antiga', 80], ['Composição artística profissional', 150],
      ['Imagem publicitária manipulada', 150, true], ['Tratamento de lote de 10 fotografias', 200]] }],
    nota: 'Imagens com manipulação complexa, reconstrução de partes ou múltiplos elementos são orçadas separadamente.'
  },
  design: {
    grupos: [{ titulo: 'Informe a quantidade de cada serviço', itens: [
      ['Criação de logotipo simples', 150], ['Identidade visual básica', 350], ['Banner digital', 80], ['Arte para Instagram', 50],
      ['Cartão de visita', 80], ['Flyer digital', 80], ['Renderização 3D de produto', 200], ['Renderização arquitetônica', 250],
      ['Planta humanizada', 150], ['Apresentação visual de projeto', 200, true]] }]
  },
  georreferenciamento: {
    modalidades: [['Já tenho o profissional habilitado (agrimensor)', 300], ['Quero que a Delta disponibilize o profissional', 900]],
    inclui: ['Planta topográfica', 'Memorial descritivo', 'Quadro de áreas e coordenadas', 'Capa e organização documental'],
    nota: 'O valor pressupõe que você forneça a documentação e os dados técnicos. Levantamento de campo, deslocamento, taxas, certificações e outros serviços não estão incluídos, salvo contratação específica. O profissional da Delta depende de análise técnica.'
  }
};

const CONDICOES = ['Os valores são preços iniciais, sujeitos à análise do material e da complexidade.',
  'Projetos complexos são avaliados individualmente.', 'Você fornece os arquivos e materiais necessários.',
  'Estão incluídas até 2 rodadas de pequenos ajustes por projeto, conforme o escopo aprovado.',
  'Mudanças de conceito ou pedidos fora do escopo são cobrados à parte.', 'Projetos urgentes têm acréscimo de 30% a 50%.',
  'Projetos de grande volume podem receber condições especiais.', 'A produção começa após a aprovação do orçamento e o pagamento do sinal combinado.'];

// escolhas: { duracao: índice ou '', videos, qtd: {'grupo-item': n}, adicionais: [índices], modalidade: índice }
function calcularServico(servico, { duracao = '', videos = 1, qtd = {}, adicionais = [], modalidade = 0 }) {
  const c = CATALOGO[servico], linhas = [];
  let total = 0, aPartir = false, consultar = false;
  const somar = ([nome, preco, minimo], n) => {
    if (preco === null) { consultar = true; linhas.push([`${nome} (${n})`, null]); return; }
    total += preco * n;
    if (minimo || c.inicial) aPartir = true;
    linhas.push([n > 1 ? `${n} x ${nome}` : nome, preco * n]);
  };
  if (c.modalidades) somar([`Documentação: ${c.modalidades[modalidade][0]}`, c.modalidades[modalidade][1]], 1);
  if (duracao !== '') somar([`Vídeo ${c.duracoes[duracao][0].toLowerCase()}`, c.duracoes[duracao][1]], videos);
  adicionais.forEach(i => somar(c.adicionais[i], videos));
  (c.grupos || []).forEach((g, gi) => g.itens.forEach((item, i) => { if (qtd[`${gi}-${i}`] > 0) somar(item, qtd[`${gi}-${i}`]); }));
  return { linhas, total, aPartir, consultar };
}
if (typeof module !== 'undefined') module.exports = { CATALOGO, calcularServico };
