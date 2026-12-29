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
      ['Apresentação visual de projeto', 200, true]] }]
  },
  site: {
    inicial: true,
    grupos: [
      { titulo: 'Sites simples', descricao: 'Sites leves, modernos e responsivos para apresentar empresas, profissionais e serviços.',
        itens: [['Página simples com textos e informações', 350], ['Site pessoal / apresentação profissional', 450], ['Site de apresentação empresarial', 550], ['Site com informações, imagens e contatos', 650], ['Portfólio profissional', 700], ['Site com até 3 páginas', 800], ['Site institucional com até 5 páginas', 1000]],
        inclui: ['Design personalizado', 'Layout para celular, tablet e computador', 'Inserção dos seus textos e imagens', 'Botões de contato e WhatsApp', 'Links para redes sociais', 'Organização das informações', 'Publicação na internet'] },
      { titulo: 'Sites profissionais e empresariais', descricao: 'Identidade visual personalizada, conteúdo bem organizado e recursos extras para o seu negócio.',
        itens: [['Landing page profissional', 800], ['Site institucional completo', 1200], ['Site comercial com apresentação de serviços', 1400], ['Site corporativo', 1800], ['Site com catálogo de produtos', 1800], ['Site com galeria de fotos e vídeos', 1500], ['Site com blog e publicações', 2000], ['Site para imobiliárias', 1800], ['Site para clínicas e profissionais', 1500], ['Site para restaurantes e estabelecimentos', 1200]],
        inclui: ['Design exclusivo', 'Animações leves', 'Galerias e apresentações', 'Formulários de contato', 'Integração com WhatsApp', 'Otimização para celular', 'SEO básico', 'Configuração e publicação'] },
      { titulo: 'Sites com animações, vídeos e 3D', descricao: 'Para marcas que querem um site diferenciado. Projetos com muitos vídeos, modelos 3D, simulações ou programação exclusiva são avaliados individualmente.',
        itens: [['Site com animações personalizadas', 1800], ['Site com transições e efeitos avançados', 2200], ['Site com vídeos de fundo', 2000], ['Site com apresentações cinematográficas', 2500], ['Site com animações 3D', 3000], ['Site com elementos 3D interativos', 3500], ['Site com efeitos VFX e CGI', 4000], ['Site com experiência visual imersiva', 5000], ['Site cinematográfico totalmente personalizado', 6000, true]],
        inclui: ['Animações durante a rolagem', 'Elementos que acompanham o mouse', 'Transições entre seções', 'Vídeos integrados ao layout', 'Modelos e objetos 3D (Three.js)', 'Luzes e partículas', 'Animações em JavaScript', 'Composições digitais'] },
      { titulo: 'Lojas virtuais e sistemas web', descricao: 'Para vender ou atender pela internet. Pagamentos, estoque, bancos de dados, APIs e serviços externos podem ter custo adicional.',
        itens: [['Catálogo digital de produtos', 1500], ['Catálogo com compra pelo WhatsApp', 1800], ['Loja virtual básica', 2500], ['Loja virtual profissional', 3500], ['Loja virtual com painel administrativo', 4500], ['Sistema de cadastro de clientes', 2500, true], ['Sistema de agendamento online', 2500, true], ['Área de login de usuários', 3000, true], ['Sistema web personalizado', null]],
        inclui: [] },
      { titulo: 'Serviços adicionais e domínio', descricao: 'Some ao seu site só o que precisar. O certificado SSL (cadeado de segurança) está incluso quando a hospedagem permite.',
        itens: [['Página adicional', 100], ['Página adicional com design exclusivo', 180], ['Galeria de imagens', 100], ['Integração com WhatsApp', 50], ['Formulário de contato', 80], ['Integração com Instagram', 50], ['Integração com Google Maps', 50], ['SEO básico (para buscadores)', 150], ['Google Analytics (estatísticas de visitas)', 100], ['Banner para o site', 100], ['Logotipo para o site', 150], ['Inserção de vídeos', 100], ['Animação personalizada de seção', 200], ['Otimização de velocidade', 150], ['Migração de site existente', 250, true], ['Novo domínio .br (registro e configuração)', 100], ['Domínio internacional (.com, .net)', null]],
        inclui: [] }],
    info: [
      ['Domínio (o endereço do site)', ['É o endereço que o cliente digita, como www.suaempresa.com.br.', 'Já tem domínio? Não há valor adicional, e a configuração está inclusa na implantação básica.', 'Não tem? O novo domínio .br custa + R$ 100, incluindo registro (padrão de R$ 40 por ano no Registro.br), configuração e implantação.', 'A renovação anual é por sua conta. Domínios internacionais podem ter outro valor.', 'O domínio é registrado no seu nome: você é o proprietário.']],
      ['Hospedagem (onde o site fica publicado)', ['Você escolhe a plataforma. A mensalidade não está incluída no desenvolvimento, salvo se constar no orçamento.', 'GitHub Pages: gratuito, quando elegível.', 'Netlify Free: gratuito dentro dos limites.', 'Vercel Hobby: gratuito para projetos pessoais não comerciais.', 'Netlify Pro: a partir de US$ 20 por mês.', 'Vercel Pro: US$ 20 por mês.', 'Hostinger: conforme o plano.', 'Hospedagem profissional personalizada: sob consulta.', 'Valores em dólar variam com câmbio e impostos.', 'Indicamos: Netlify para sites estáticos, hospedagem profissional para empresas e, para sistemas, uma com banco de dados.']],
      ['Manutenção e suporte (opcional, por mês)', ['Básico, R$ 50: verificação e pequenos ajustes.', 'Essencial, R$ 100: atualização de textos e imagens.', 'Profissional, R$ 180: atualizações, ajustes e suporte.', 'Premium, R$ 300: manutenção contínua e melhorias.', 'Hospedagem, domínio, licenças e serviços externos não estão incluídos.']],
      ['O que você precisa enviar', ['Nome da empresa ou profissional e logotipo, se tiver.', 'Textos, fotos, vídeos e materiais de divulgação.', 'Telefone, WhatsApp, redes sociais e endereço, se necessário.', 'E-mail para o cadastro do domínio e o domínio atual, se já tiver.', 'Não precisamos da senha do seu e-mail: você cria e acessa as contas e autoriza a Delta a configurar.']],
      ['Como funciona a contratação', ['A quantidade de páginas e funções é definida antes de começar.', 'O projeto começa após a aprovação do orçamento e o pagamento do sinal.', 'Até 2 rodadas de pequenos ajustes dentro do escopo aprovado.', 'Mudanças de estrutura ou de funções são cobradas à parte.', 'Projetos urgentes têm acréscimo de 30% a 50%.', 'Domínio, hospedagem, plugins e licenças podem gerar custos.', 'Quando o projeto for finalizado, você recebe um aviso na aba Finalizados, em Meus pedidos, com o link para baixar. Para isso, salve o pedido no site.', 'Depois de publicar, você recebe o endereço do site.', 'Propriedade do domínio e direitos sobre os materiais seguem o contrato.']]],
    nota: 'Preços iniciais, conforme a complexidade. Domínio, hospedagem e manutenção mensal são explicados na seção de preços de sites.'
  },
  georreferenciamento: {
    modalidades: [['Já tenho o profissional habilitado (agrimensor)', 300], ['Quero que a Delta disponibilize o profissional', 900]],
    inclui: ['Planta topográfica', 'Memorial descritivo', 'Quadro de áreas e coordenadas', 'Capa e organização documental'],
    nota: 'O valor pressupõe que você forneça a documentação e os dados técnicos. Levantamento de campo, deslocamento, taxas, certificações e outros serviços não estão incluídos, salvo contratação específica. O profissional da Delta depende de análise técnica.'
  }
};

const CONDICOES = ['Quando o projeto for finalizado, você recebe um aviso na aba Finalizados, em Meus pedidos, com o link para baixar. Para isso, salve o pedido no site.', 'Os valores são preços iniciais, sujeitos à análise do material e da complexidade.',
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
