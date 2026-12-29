/** Textos do tour guiado (primeiro acesso) e da Central de ajuda. Um só lugar para manter o que o sistema faz e não faz. */

/** target: item do menu (data-tour) que o tour destaca; sem target, o cartão fica no centro. help: âncora na Central de ajuda. */
/** Quem enxerga: all = todo o time; staff = advogado(a) e admin; admin = só admin. */
export type Audience = 'all' | 'staff' | 'admin';
export type TourStep = { title: string; text: string; target?: string; help?: string; audience?: Audience };

/** advogado(a) e admin veem o que é 'staff'; só admin vê o que é 'admin'. */
export const canSee = (role: string, a: Audience = 'all') => a === 'all' || (a === 'staff' && (role === 'admin' || role === 'lawyer')) || (a === 'admin' && role === 'admin');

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
    title: 'Caixa de entrada',
    text: 'Tela de consulta: tudo o que foi capturado do Projuris, do Domicílio e do DJEN, na ordem em que chegou. Aqui você só olha. Para classificar, confirmar, descartar ou cadastrar um processo novo, use Distribuições.',
    target: '/caixa-entrada', help: 'caixa',
  },
  {
    title: 'Distribuições',
    text: 'Processos novos que chegaram (Projuris, Domicílio e diários) e ainda não existem no FocoJur. Confira os dados, classifique, confirme (já dá para criar a tarefa com prazo), marque como duplicado ou descarte. Marque vários e use “Pedir sugestão da IA” para analisar em massa. O que for confirmado segue para Processos.',
    target: '/triagem', help: 'distribuicoes',
  },
  {
    title: 'Publicações',
    text: 'Cada novidade de um processo já cadastrado (intimação, despacho, decisão) cai aqui como pendente. Leia o resumo, veja o prazo sugerido e decida: criar a tarefa, atualizar a que já existe ou ignorar com motivo. Dá para marcar várias e gerar o resumo e o prazo com a IA de uma vez. Filtre por fonte, UF e por quantos dias atrás foi publicada.',
    target: '/publicacoes', help: 'publicacoes',
  },
  {
    title: 'Tarefas e prazos',
    text: 'Toda tarefa tem prazo limite (o fatal) e, se quiser, prazo interno. Veja em quadro, lista, calendário ou linha do tempo, filtre por responsável e por dia. Tarefa sem responsável fica visível para todas as pessoas da equipe.',
    target: '/tarefas', help: 'tarefas',
  },
  {
    title: 'Processos',
    text: 'A ficha de cada processo reúne partes, objeto, valores, situação, histórico de publicações e tarefas. Use a busca e os filtros (carteira, situação, carteira parada). Processo em andamento sem nenhuma movimentação há mais de 30 dias ganha o selo “parado”, exceto os que aguardam sentença.',
    target: '/processos', help: 'processos',
  },
  {
    title: 'Procon',
    text: 'Reclamações e audiências em órgãos de defesa do consumidor. Funciona como Processos: ficha, partes, prazos, tarefas e histórico, só que numa carteira separada.',
    target: '/procon', help: 'procon',
  },
  {
    title: 'Painéis',
    text: 'Números por período (mês, ano ou datas livres). No Painel de Contencioso ficam também as metas e as diárias, em pop-up. Os painéis do Contencioso e os gerais continuam separados.',
    target: '/paineis', help: 'paineis',
  },
  {
    title: 'Conectores',
    text: 'Mostra de onde vêm as publicações e movimentações e se a última consulta de cada fonte deu certo. Se uma fonte falhar ou parar, o admin é avisado por e-mail. O que buscar se define em Monitoramento.',
    target: '/conectores', help: 'conectores',
  },
  {
    title: 'Configurações do Jurídico',
    text: 'Para advogado(a) e admin: Listas oficiais (os valores fechados dos cadastros), Importação da base (planilha), Feriados (calendário forense que entra no cálculo dos prazos) e Monitoramento (o que o sistema busca nos diários).',
    target: '/admin/listas', help: 'listas', audience: 'staff',
  },
  {
    title: 'Administração',
    text: 'Só para admin: Usuários (criar contas e definir perfis), Auditoria (tudo o que cada pessoa fez), Modelos de IA e Custos de IA.',
    target: '/admin/usuarios', help: 'usuarios', audience: 'admin',
  },
  {
    title: 'Sua conta e a Central de ajuda',
    text: 'No menu do seu perfil (canto superior direito) ficam Minha conta (nome, senha, sessões, resumo diário por e-mail), o tema claro ou escuro e a Central de ajuda (por segurança, a sessão encerra sozinha depois de 30 minutos sem atividade), que explica tudo o que o sistema faz e o que ele não faz. O sininho mostra, em vermelho, quantas publicações chegaram desde a última vez que você o abriu; quando não há novidade, mostra o total que espera decisão. A lista vem com o prazo sugerido mais próximo primeiro.',
    target: 'perfil', help: 'conta',
  },
];

export type HelpArea = { id: string; title: string; href?: string; audience?: Audience; does: string[]; doesNot?: string[] };

export const AUDIENCE_TITLE: Record<Audience, string> = { all: 'Para todo o time', staff: 'Configurações (advogado(a) e admin)', admin: 'Administração (só admin)' };

export const HELP_AREAS: HelpArea[] = [
  {
    id: 'captura', title: 'Captura automática', href: '/conectores',
    does: [
      'Busca no DJEN (Diário de Justiça Eletrônico Nacional) as publicações dos termos monitorados e dos números de processo cadastrados.',
      'Em Distribuições, o botão “Buscar publicações no DJEN” consulta o diário pelo número do processo e junta ao item o que ainda não estava nele.',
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
      'Sugestão da IA (carteira, objeto, pedido, contrato): em um processo, ou em massa marcando vários (até 20 por vez). Mostra a confiança e o que faltou no texto; dá para recusar, refazer a análise, pedir nova sugestão ou excluir a recusada.',
      'Procura sozinha no DJEN as publicações do processo antes de analisar, para a IA ter mais texto.',
      'Permite confirmar o cadastro, já criando a tarefa com prazo, marcar como duplicado ou descartar com motivo.',
      'Mostra o acompanhamento semanal ou quinzenal (sempre em dia útil) antes de criar a tarefa.',
    ],
    doesNot: [
      'Não cadastra o processo sozinho quando há dúvida sobre a parte ou a classificação: uma pessoa confirma.',
      'A IA só sugere. Quando o texto só traz a classe do processo, ela deixa objeto e pedido em branco em vez de chutar.',
    ],
  },
  {
    id: 'publicacoes', title: 'Publicações', href: '/publicacoes',
    does: [
      'Mostra uma publicação por processo na fila de pendentes; as novas do mesmo processo entram agrupadas nela.',
      'Resume o texto, aponta pontos de atenção e sugere o prazo (com base legal e dias úteis).',
      'O resumo e o prazo da IA são gerados pelo botão “Gerar resumo e prazo com a IA”, em uma publicação ou em massa (marque várias; até 20 por vez, só as que ainda não têm resumo). A IA automática dos robôs pode estar desligada para economizar.',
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
      'Permite vários responsáveis por tarefa, quadro por coluna, lista, calendário e linha do tempo (barras da abertura da tarefa até o prazo, por responsável ou por coluna).',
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
    id: 'caixa', title: 'Caixa de entrada', href: '/caixa-entrada',
    does: ['Mostra tudo o que foi capturado do Projuris, do Domicílio e do DJEN, para consulta.'],
    doesNot: ['Não é onde se decide: para classificar, confirmar, descartar ou cadastrar processo novo, use Distribuições.'],
  },
  {
    id: 'procon', title: 'Procon', href: '/procon',
    does: ['Reúne reclamações e audiências em órgãos de defesa do consumidor.', 'Funciona como Processos: ficha, partes, prazos, tarefas e histórico.'],
  },
  {
    id: 'conectores', title: 'Conectores', href: '/conectores',
    does: ['Mostra de onde vêm as publicações e movimentações e se a última consulta deu certo.', 'Três falhas seguidas, consultas parciais repetidas ou a consulta do DJEN parada por muito tempo geram e-mail aos admins (no máximo um aviso por dia para cada problema).'],
    doesNot: ['Não configura nada por aqui: o que buscar se define em Monitoramento (advogado(a) e admin).'],
  },
  {
    id: 'conta', title: 'Minha conta e acesso', href: '/conta',
    does: [
      'Você edita o nome, troca a senha (encerrando as outras sessões), vê e encerra sessões e escolhe o tema.',
      'Existem três perfis: admin, advogado(a) e leitura. Leitura só consulta; advogado(a) edita tudo e usa as Configurações; só o admin vê a Administração (usuários, auditoria e IA).',
      'Tudo o que alguém altera fica na Auditoria (visível para admin).',
    ],
    doesNot: ['Não há cadastro público: só o admin cria usuários.'],
  },
  {
    id: 'listas', title: 'Listas oficiais', href: '/admin/listas', audience: 'staff',
    does: [
      'Mantém os valores fechados usados nos cadastros (tipos de tarefa, objetos, situações, tipos de desligamento, cargos, lojas e outros).',
      'A Loja do processo é uma escolha entre as lojas da lista. Quando a planilha traz um texto que não casa com nenhuma, ele é mantido e aparece como “fora da lista” até alguém acertar.',
      'Permite descrever cada item: a descrição vira dica na tela e orienta a IA a escolher entre as opções.',
      'Guarda o histórico da fórmula do valor de risco, com simulador.',
    ],
    doesNot: ['Desativar um item não apaga o histórico: quem já usou continua vendo o valor.'],
  },
  {
    id: 'importacao', title: 'Importação da base', href: '/admin/importacao', audience: 'staff',
    does: [
      'Traz a planilha Contencioso: os processos ativos vão para Distribuições e os arquivados entram direto em Processos, só para consulta.',
      'Você confere o de-para das colunas e vê a prévia antes de confirmar; a execução roda em segundo plano.',
    ],
    doesNot: ['Não recadastra o que já existe: processos que já estão no FocoJur são pulados.'],
  },
  {
    id: 'feriados', title: 'Feriados', href: '/admin/feriados', audience: 'staff',
    does: [
      'Os prazos em dias úteis excluem sábados, domingos e feriados; os nacionais valem para todos.',
      'Você cadastra feriados estaduais, municipais e do tribunal, que só entram na conta dos processos daquela UF, cidade ou vara.',
    ],
    doesNot: ['Sem calendário local cadastrado, o sistema não adivinha: a sugestão de prazo avisa “conferir feriados locais”.'],
  },
  {
    id: 'monitoramento', title: 'Monitoramento', href: '/admin/monitoramento', audience: 'staff',
    does: [
      'Define o que o FocoJur busca nos diários (termos) e quais lojas e CNPJs fazem parte do grupo.',
      'Permite buscar de novo e rodar um conector na hora; variação de nome de parte fica aqui para aprovar ou rejeitar.',
    ],
    doesNot: ['Não altera as fontes em si: só define o que procurar nelas.'],
  },
  {
    id: 'usuarios', title: 'Usuários', href: '/admin/usuarios', audience: 'admin',
    does: [
      'Só o admin cria contas: a pessoa entra com senha temporária e cria a definitiva no primeiro acesso.',
      'Define o perfil: admin, advogado(a) ou leitura.',
      'Um admin altera advogado(a) e leitura; quem altera outros admins é o admin master, e a conta master não é alterada por ninguém.',
    ],
    doesNot: ['Não há cadastro aberto: ninguém se cadastra sozinho.'],
  },
  {
    id: 'auditoria', title: 'Auditoria', href: '/admin/auditoria', audience: 'admin',
    does: ['Mostra tudo o que cada pessoa fez: quem, o quê, em qual registro e quando (horário de Brasília), com filtros.'],
    doesNot: ['Não permite editar nem apagar registros, nem para o admin.'],
  },
  {
    id: 'ia', title: 'Modelos de IA', href: '/admin/ia', audience: 'admin',
    does: ['Escolhe o modelo de cada tarefa de IA (resumo, classificação, prazo), entre os disponíveis no OpenRouter. O padrão do sistema é o mesmo modelo nas cinco tarefas.'],
    doesNot: ['A IA só sugere: nunca decide nem calcula o prazo, quem calcula é o sistema.'],
  },
  {
    id: 'custos', title: 'Custos de IA', href: '/admin/ia/custos', audience: 'admin',
    does: ['Mostra custo e tokens de cada chamada ao OpenRouter, em reais e dólares, por período, com exportação em CSV.'],
  },
];

export const HELP_FAQ: { q: string; a: string }[] = [
  { q: 'Para que serve o botão com as duas setas no topo das telas?', a: 'Ele atualiza os dados da tela na hora, sem perder filtros nem a página em que você está. Use quando alguém da equipe pode ter mudado algo.' },
  { q: 'Por que o sistema pergunta “Confirmar?” antes de algumas ações?', a: 'É uma proteção: sair da conta, excluir, descartar, ignorar, encerrar e criar processo ou tarefa pedem uma confirmação para evitar clique sem querer. Cancelar não muda nada.' },
  { q: 'Por que uma publicação não aparece?', a: 'O processo precisa estar cadastrado com o monitoramento ligado, e a fonte (DJEN ou Projuris) precisa ter publicado. Processos que ainda não existem aparecem em Distribuições.' },
  { q: 'A mesma publicação chegou por duas fontes. Vou receber duas vezes?', a: 'Não. O sistema junta o mesmo ato vindo do DJEN, do Projuris ou do portal em uma só publicação e mostra as outras fontes em “Também recebido por”.' },
  { q: 'Posso confiar no prazo sugerido?', a: 'Ele é calculado pelo sistema a partir do texto e da regra, com a base legal à vista, mas é uma sugestão: a advogada confere e confirma antes de criar a tarefa.' },
  { q: 'O que significa “processo parado”?', a: 'Em andamento, sem movimentação há mais de 30 dias corridos. Não vale para os que aguardam sentença. Veja a lista em Processos, filtro Monitoramento > “Carteira parada (30+ dias)”.' },
  { q: 'Ignorei uma publicação sem querer. E agora?', a: 'Ela continua em Publicações > Tratadas, com quem ignorou, quando e o motivo, e a ação fica registrada na Auditoria.' },
  { q: 'Por que a IA deixou objeto e pedido em branco?', a: 'Porque o texto que o sistema tem só diz a classe do processo (ex.: Procedimento do Juizado Especial Cível). Sem indício, a IA não chuta. Use “Buscar publicações no DJEN” e peça “Refazer análise” quando a primeira publicação sair.' },
  { q: 'A IA gasta sozinha?', a: 'Só quando alguém clica (em um item ou em massa). A IA automática dos robôs está desligada por padrão no ambiente de testes e pode ser religada pelo administrador de infraestrutura.' },
  { q: 'Por que fui desconectado do sistema?', a: 'A sessão encerra sozinha depois de 30 minutos sem atividade, por segurança. No último minuto aparece um aviso com a opção de continuar conectado. Entre de novo e continue de onde parou.' },
  { q: 'Como rever o tour de boas-vindas?', a: 'No menu do seu perfil, em “Tour guiado”, ou no botão desta página.' },
];
