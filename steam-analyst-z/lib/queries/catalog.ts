// Vocabulário fechado das queries. O LLM escolhe chaves destes mapas;
// só os fragmentos SQL daqui entram na query (nada de SQL vindo do modelo).
import { config } from "../../config.ts";

const {
  minReviewsForRating: minReviews,
  maxPrice,
  maxAchievements,
  maxPlaytimeHours,
} = config.queries;

// preço conhecido e plausível (0 sem ser grátis = fora de venda; US$ 999 = jogo de piada)
const validPrice = `NOT is_free AND price > 0 AND price <= ${maxPrice}`;
const validPlaytime = `playtime_hours > 0 AND playtime_hours <= ${maxPlaytimeHours}`;

export const METRICS = {
  games: { label: "Jogos", sql: "count()" },
  owners: { label: "Donos estimados", sql: "sum(owners_mid)" },
  // receita estimada (Boxleiter): reviews × 30 × preço cheio; grátis = 0
  revenue: { label: "Receita estimada (US$)", sql: "sum(est_revenue)" },
  reviews: { label: "Reviews", sql: "sum(total_reviews)" },
  // nota ajustada (score): jogos com poucas reviews não dominam o ranking
  avg_rating: {
    label: "Avaliação ajustada média (%)",
    sql: `round(avgIf(score, total_reviews >= ${minReviews}) * 100, 1)`,
  },
  avg_price: {
    label: "Preço médio (US$)",
    sql: `round(avgIf(price, ${validPrice}), 2)`,
  },
  avg_playtime: {
    label: "Tempo de jogo médio (h)",
    sql: `round(avgIf(playtime_hours, ${validPlaytime}), 1)`,
  },
  peak_ccu: { label: "Pico de jogadores simultâneos", sql: "sum(peak_ccu)" },
} as const;

export const DIMENSIONS = {
  genre: { label: "Gênero", sql: "arrayJoin(genres)" },
  tag: { label: "Tag", sql: "arrayJoin(tags)" },
  category: { label: "Categoria", sql: "arrayJoin(categories)" },
  publisher: { label: "Publisher", sql: "arrayJoin(publishers)" },
  developer: { label: "Desenvolvedora", sql: "arrayJoin(developers)" },
  year: { label: "Ano", sql: "toString(release_year)" },
  platform: { label: "Plataforma", sql: "arrayJoin(platforms)" },
  game: { label: "Jogo", sql: "name" },
} as const;

// Campos numéricos por jogo (eixos do scatter e ordenação da busca)
export const GAME_FIELDS = {
  price: { label: "Preço (US$)", sql: "price", where: validPrice },
  rating: {
    label: "Avaliação ajustada (%)",
    sql: "round(score * 100, 1)",
    where: `total_reviews >= ${minReviews}`,
  },
  owners: {
    label: "Donos estimados",
    sql: "owners_mid",
    where: "owners_mid > 0",
  },
  revenue: {
    label: "Receita estimada (US$)",
    sql: "est_revenue",
    where: "est_revenue > 0",
  },
  reviews: {
    label: "Reviews",
    sql: "total_reviews",
    where: "total_reviews > 0",
  },
  playtime: {
    label: "Tempo de jogo (h)",
    sql: "playtime_hours",
    where: validPlaytime,
  },
  peak_ccu: {
    label: "Pico de jogadores",
    sql: "peak_ccu",
    where: "peak_ccu > 0",
  },
  metacritic: {
    label: "Metacritic",
    sql: "metacritic_score",
    where: "metacritic_score > 0",
  },
  achievements: {
    label: "Conquistas",
    sql: "achievements",
    where: `achievements > 0 AND achievements <= ${maxAchievements}`,
  },
  release_date: { label: "Lançamento", sql: "release_date", where: "1" },
} as const;

export type Metric = keyof typeof METRICS;
export type Dimension = keyof typeof DIMENSIONS;
export type GameField = keyof typeof GAME_FIELDS;

export const metricKeys = Object.keys(METRICS) as [Metric, ...Metric[]];
export const dimensionKeys = Object.keys(DIMENSIONS) as [
  Dimension,
  ...Dimension[],
];
export const gameFieldKeys = Object.keys(GAME_FIELDS) as [
  GameField,
  ...GameField[],
];

// métricas de média ficam ruidosas em grupos pequenos
export const isAverage = (metric: Metric) => metric.startsWith("avg_");
