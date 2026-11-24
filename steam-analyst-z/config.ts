// Configuração que não é segredo. Segredos ficam no .env

export const config = {
  llm: {
    // modelos gratuitos do OpenRouter com suporte a tool calling
    // o primeiro é o principal; os outros entram como fallback automático
    // escolha a ordem rodando: npm run eval (nov/2026: os dois Nemotron acertaram 8/8;
    // o Gemma ficou bloqueado por rate limit e virou reserva)
    models: [
      "nvidia/nemotron-3-ultra-550b-a55b:free",
      "nvidia/nemotron-3.5-super-vl:free",
      "google/gemma-4-31b-it:free",
    ],
    provider: {
      sort: "throughput" as const,
    },
    temperature: 0,
    // máximo de passos do loop do agente (tool call -> resposta -> tool call...)
    maxSteps: 8,
    // quantas falhas seguidas de run_query (SQL do LLM) toleramos por mensagem
    maxSqlFailures: 3,
    appTitle: "Steam Analyst - ClickHouse + Generative UI",
  },

  clickhouse: {
    database: "steam",
    agentUser: "steam_agent",
    requestTimeoutMs: 30_000,
  },

  queries: {
    // jogos com poucas reviews distorcem médias de avaliação
    minReviewsForRating: 50,
    // outliers: preços de piada (US$ 999), spam de conquistas, tempos de jogo impossíveis
    // ficam fora de médias, eixos e ordenações
    maxPrice: 200,
    maxAchievements: 1000,
    maxPlaytimeHours: 500,
    maxRankItems: 25,
    maxPieSlices: 6,
    maxTrendSeries: 6,
    // o navegador não precisa de 120 mil pontos: amostramos no banco
    scatterSampleSize: 2000,
    maxGames: 24,
  },

  // MCP oficial do ClickHouse via stdio (mesmo padrão dos exemplos da pós)
  // https://github.com/ClickHouse/mcp-clickhouse
  mcp: {
    command: "uvx",
    args: ["mcp-clickhouse"],
  },

  dataset: {
    // https://www.kaggle.com/datasets/fronkongames/steam-games-dataset
    jsonPath: "data/games.json",
    // jogos por INSERT na ingestão
    batchSize: 5000,
  },
};
