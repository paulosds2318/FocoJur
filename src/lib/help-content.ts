/** Textos do tour guiado (primeiro acesso) e da Central de ajuda. Um só lugar para manter o que o sistema faz e não faz. */

/** target: item do menu (data-tour) que o tour destaca; sem target, o cartão fica no centro. help: âncora na Central de ajuda. */
export type TourStep = { title: string; text: string; target?: string; help?: string };

export const TOUR_STEPS: TourStep[] = [
  {
    title: 'Bem-vindo(a) ao FocoJur',
    text: 'Aqui o Jurídico acompanha os processos da Foco: o sistema busca as publicações e distribuições, mostra o que chegou e ajuda a transformar cada novidade em tarefa com prazo. Este tour leva menos de 2 minutos. Você pode pular agora e rever quando quiser, em “Tour guiado” no menu do seu perfil.',
  },
  {
    title: 'Início e Lembretes',
    text: 'O Início mostra o resumo do dia: o que está atrasado, o que vence hoje e a Agenda da equipe. Ao abrir o sistema aparece o pop-up de Lembretes (uma vez por dia) com atrasos, hoje, amanhã, audiências e prazos da semana e o aviso de processos parados. O botão “Lembretes” reabre quando quiser.',
    target: '/inicio', help: '',
  },
  {
    title: 'Distribuições',
    text: 'Processos novos que chegaram (Projuris, Domicílio e diários) e ainda não existem no FocoJur. Confira os dados, classifique, confirme (já dá para criar a tarefa com prazo), marque como duplicado ou descarte. O que for confirmado segue para Processos.',
    target: '/triagem', help: 'distribuicoes',
  },
  {
    title: 'Publicações',
    text: 'Cada novidade de um processo já cadastrado (intimação, despacho, decisão) cai aqui como pendente. Leia o resumo, veja o prazo sugerido e decida: criar a tarefa, atualizar a que já existe ou ignorar com motivo. Dá para filtrar por fonte, UF e por quantos dias atrás foi publicada.',
    target: '/publicacoes', help: 'publicacoes',
  },
  {
    title: 'Tarefas e prazos',
    text: 'Toda tarefa tem prazo limite (o fatal) e, se quiser, prazo interno. Veja em quadro, lista ou calendário, filtre por responsável e por dia. Tarefa sem responsável fica visível para todas as pessoas da equipe.',
    target: '/tarefas', help: 'tarefas',
  },
  {
    title: 'Processos',
    text: 'A ficha de cada processo reúne partes, objeto, valores, situação, histórico de publicações e tarefas. Use a busca e os filtros (carteira, situação, carteira parada). Processo em andamento sem nenhuma movimentação há mais de 30 dias ganha o selo “parado”, exceto os que aguardam sentença.',
    target: '/processos', help: 'processos',
  },
  {
    title: 'Painéis',
    text: 'Números por período (mês, ano ou datas livres). No Painel de Contencioso ficam também as metas e as diárias, em pop-up. Os painéis do Contencioso e os gerais continuam separados.',
    target: '/paineis', help: 'paineis',
  },
  {
    title: 'Sua conta e a Central de ajuda',
    text: 'No menu do seu perfil (canto superior direito) ficam Minha conta (nome, senha, sessões, resumo diário por e-mail), o tema claro ou escuro e a Central de ajuda, que explica tudo o que o sistema faz e o que ele não faz. O sininho avisa das publicações que esperam decisão.',
    target: 'perfil', help: 'conta',
  },
];

export type HelpArea = { id: string; title: string; href?: string; does: string[]; doesNot?: string[] };

export const HELP_AREAS: HelpArea[] = [
  {
    id: 'captura', title: 'Captura automática', href: '/conectores',
    does: [
      'Busca no DJEN (Diário de Justiça Eletrônico Nacional) as publicações dos termos monitorados e dos números de processo cadastrados.',
      'Busca no Projuris as distribuições (processos novos) e as publicações dos processos que já estão no FocoJur.',
      'Recebe a mesma publicação por mais de uma fonte e mostra uma só, indicando “também recebido por” as outras.',
      'Confere se a Foco aparece mesmo nas partes; dúvida de nome vai para conferência, nunca é descartada sozinha.',
    ],
    doesNot: [
      'Não consulta os portais dos tribunais por robô: esses adaptadores ainda estão desligados.',
      'Não acessa processo em segredo de justiça.',
      'Não contorna captcha nem login de tribunal.',
      'Só vê o que as fontes publicam: se a fonte não trouxe, o sistema não tem.',
    ],
  },
  {
    id: 'distribuicoes', title: 'Distribuições', href: '/triagem',
    does: [
      'Lista os processos novos que ainda não existem no FocoJur, com sugestão de classificação.',
      'Permite confirmar o cadastro, já criando a tarefa com prazo, marcar como duplicado ou descartar com motivo.',
      'Mostra o acompanhamento semanal ou quinzenal (sempre em dia útil) antes de criar a tarefa.',
    ],
    doesNot: ['Não cadastra o processo sozinho quando há dúvida sobre a parte ou a classificação: uma pessoa confirma.'],
  },
  {
    id: 'publicacoes', title: 'Publicações', href: '/publicacoes',
    does: [
      'Mostra uma publicação por processo na fila de pendentes; as novas do mesmo processo entram agrupadas nela.',
      'Resume o texto, aponta pontos de atenção e sugere o prazo (com base legal e dias úteis).',
      'Filtra por fonte, UF, carteira, desfecho, quem tratou e pelos últimos dias (hoje, 7, 15, 30, 60 ou 90).',
      'Guarda o histórico: quem tratou, quando e o que decidiu.',
    ],
    doesNot: [
      'Não decide nada sozinho: a publicação só sai da fila quando alguém cria a tarefa ou ignora com motivo.',
      'Não gera publicação para processo com o monitoramento desligado.',
    ],
  },
  {
    id: 'tarefas', title: 'Tarefas, prazos e Agenda', href: '/tarefas',
    does: [
      'Calcula o prazo limite e o prazo interno em dias úteis, considerando os feriados cadastrados.',
      'Permite vários responsáveis por tarefa, quadro por coluna, lista e calendário.',
      'Mostra a Agenda (audiências, prazos limite e internos, acompanhamentos) com filtros; o padrão é “Hoje”.',
      'Envia por e-mail o resumo diário de prazos (cada pessoa pode desligar em Minha conta).',
    ],
    doesNot: [
      'A IA não calcula prazo: quem calcula é o sistema, pelas regras e feriados.',
      'Não protocola petições nem peticiona nos tribunais.',
      'Não conhece feriado local que ninguém cadastrou: confira em Feriados.',
    ],
  },
  {
    id: 'processos', title: 'Processos', href: '/processos',
    does: [
      'Mantém a ficha completa: partes, objeto, valores, prognóstico, situação, tarefas e histórico.',
      'Marca como “parado” o processo em andamento sem movimentação há mais de 30 dias (menos os que aguardam sentença) e avisa nos Lembretes.',
      'Importa a base em planilha (Importação da base), com prévia antes de gravar.',
    ],
    doesNot: [
      'Não exclui de verdade: a exclusão é lógica e só o admin faz.',
      'Não substitui o Projuris na fase em que os dois rodam em paralelo.',
    ],
  },
  {
    id: 'paineis', title: 'Painéis', href: '/paineis',
    does: [
      'Mostra números do contencioso por período (mês, ano ou datas livres, até 5 anos).',
      'Traz metas e diárias em pop-up no Painel de Contencioso.',
    ],
    doesNot: ['Só mostra o que está cadastrado: dado que não foi preenchido não entra nos números.'],
  },
  {
    id: 'conta', title: 'Minha conta e acesso', href: '/conta',
    does: [
      'Você edita o nome, troca a senha (encerrando as outras sessões), vê e encerra sessões e escolhe o tema.',
      'Existem três perfis: admin, advogado(a) e leitura. Leitura só consulta.',
      'Tudo o que alguém altera fica na Auditoria (visível para admin).',
    ],
    doesNot: ['Não há cadastro público: só o admin cria usuários.'],
  },
];

export const HELP_FAQ: { q: string; a: string }[] = [
  { q: 'Por que uma publicação não aparece?', a: 'O processo precisa estar cadastrado com o monitoramento ligado, e a fonte (DJEN ou Projuris) precisa ter publicado. Processos que ainda não existem aparecem em Distribuições.' },
  { q: 'A mesma publicação chegou por duas fontes. Vou receber duas vezes?', a: 'Não. O sistema junta o mesmo ato vindo do DJEN, do Projuris ou do portal em uma só publicação e mostra as outras fontes em “Também recebido por”.' },
  { q: 'Posso confiar no prazo sugerido?', a: 'Ele é calculado pelo sistema a partir do texto e da regra, com a base legal à vista, mas é uma sugestão: a advogada confere e confirma antes de criar a tarefa.' },
  { q: 'O que significa “processo parado”?', a: 'Em andamento, sem movimentação há mais de 30 dias corridos. Não vale para os que aguardam sentença. Veja a lista em Processos, filtro Monitoramento > “Carteira parada (30+ dias)”.' },
  { q: 'Ignorei uma publicação sem querer. E agora?', a: 'Ela continua em Publicações > Tratadas, com quem ignorou, quando e o motivo, e a ação fica registrada na Auditoria.' },
  { q: 'Como rever o tour de boas-vindas?', a: 'No menu do seu perfil, em “Tour guiado”, ou no botão desta página.' },
];
