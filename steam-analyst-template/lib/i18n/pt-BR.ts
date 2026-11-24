// Textos da interface em português (idioma padrão). en.ts e es.ts seguem este formato.
export const ptBR = {
  meta: {
    flag: "🇧🇷",
    name: "Português",
    short: "PT",
    intl: "pt-BR",
    speech: "pt-BR",
    modelLanguage: "português do Brasil",
  },
  header: {
    title: "Steam Analyst · ClickHouse + Generative UI",
    theme: "Alternar tema",
    language: "Idioma",
  },
  thread: {
    welcome: "Pergunte qualquer coisa sobre ~120 mil jogos da Steam",
    placeholder: "Pergunte ou clique no microfone…",
    discardRecording: "Descartar gravação",
    reasoning: "Raciocínio",
  },
  tool: {
    running: "Executando a ferramenta",
    waiting: "Aguardando a ferramenta",
    used: "Usou a ferramenta",
    cancelled: "Ferramenta cancelada",
    failed: "Ferramenta falhou",
    cancelledShort: "Cancelado",
    unfinished: "A consulta não terminou",
    loading: {
      rank_by: "Calculando ranking no ClickHouse…",
      trend_over_time: "Agregando ano a ano…",
      compare_scatter: "Amostrando jogos no banco…",
      search_games: "Buscando jogos…",
      show_game: "Carregando a ficha do jogo…",
      run_query: "Executando SQL via MCP…",
    },
  },
  card: {
    showSql: "Ver SQL",
    hideSql: "Esconder SQL",
    params: "parâmetros",
    rowsRead: "linhas lidas",
    processed: "processados",
    back: "Voltar",
    cancel: "Cancelar",
    games: "jogos",
    topGames: "Top jogos",
    topGamesOf: "Top jogos de",
    noGames: "Nenhum jogo encontrado.",
    clickBar: "Clique em uma barra para ver os jogos",
    clickSlice: "Clique em uma fatia para ver os jogos",
    clickBarGame: "Clique em uma barra para ver o jogo",
    clickYear: "Clique em um ano para ver os jogos",
    scatterHint: "Amostra feita no banco · clique em um ponto para ver o jogo",
  },
  nextSteps: { title: "Explore também", yes: "Sim", no: "Não" },
  sql: {
    clickToAsk: "Clique em um item para pedir detalhes ao agente",
    drillPrompt: (title: string, column: string, value: string) =>
      `Detalhe "${value}" (${column}) do resultado "${title}": quais jogos estão por trás desse número?`,
    viaMcp: "SQL via MCP",
    fixedOnAttempt: (n: number) => `corrigido na ${n}ª tentativa`,
    attemptFailed: (n: number) => `Tentativa ${n} falhou`,
    gaveUp: "Limite de tentativas atingido",
    rows: "linhas",
    showTable: "ver tabela",
    hideTable: "esconder tabela",
  },
  game: {
    free: "Grátis",
    price: "Preço",
    rating: "Avaliação",
    reviews: "Reviews",
    owners: "Donos",
    peak: "Pico simultâneo",
    playtime: "Tempo médio",
    revenue: "Receita estimada",
  },
  metrics: {
    games: "Jogos",
    owners: "Donos estimados",
    revenue: "Receita estimada (US$)",
    reviews: "Reviews",
    avg_rating: "Avaliação ajustada média (%)",
    avg_price: "Preço médio (US$)",
    avg_playtime: "Tempo de jogo médio (h)",
    peak_ccu: "Pico de jogadores simultâneos",
  },
  dimensions: {
    genre: "Gênero",
    tag: "Tag",
    category: "Categoria",
    publisher: "Publisher",
    developer: "Desenvolvedora",
    year: "Ano",
    platform: "Plataforma",
    game: "Jogo",
  },
  fields: {
    price: "Preço (US$)",
    rating: "Avaliação ajustada (%)",
    owners: "Donos estimados",
    revenue: "Receita estimada (US$)",
    reviews: "Reviews",
    playtime: "Tempo de jogo (h)",
    peak_ccu: "Pico de jogadores",
    metacritic: "Metacritic",
    achievements: "Conquistas",
    release_date: "Lançamento",
  },
  suggestions: [
    {
      title: "Conquistas x tempo de jogo",
      label: "jogos com mais conquistas prendem mais?",
      prompt:
        "Jogos com mais conquistas prendem mais o jogador? Correlacione número de conquistas com tempo médio de jogo",
    },
    {
      title: "Tags que combinam",
      label: "o que vem junto com roguelike?",
      prompt:
        "Quais tags mais aparecem junto com roguelike? E qual dessas combinações tem a maior receita estimada?",
    },
    {
      title: "Veteranas x estreantes",
      label: "publishers antigas fazem jogos melhores?",
      prompt:
        "Publishers veteranas (primeiro jogo antes de 2010) fazem jogos melhores que as estreantes? Compare avaliação ajustada e receita estimada média",
    },
    {
      title: "Publishers mais rentáveis",
      label: "com 10+ jogos",
      prompt:
        "Quais publishers com pelo menos 10 jogos têm a maior receita estimada média por jogo?",
    },
    {
      title: "Melhor mês",
      label: "para lançar um indie",
      prompt:
        "Qual o melhor mês para lançar um jogo indie? Compare número de lançamentos e avaliação ajustada média por mês",
    },
    {
      title: "Painel completo",
      label: "de RPG em 3 gráficos",
      prompt:
        "Monte um painel sobre RPG com 3 gráficos: lançamentos por ano, top 10 jogos por receita estimada e preço x avaliação",
    },
  ],
};

export type Messages = typeof ptBR;
