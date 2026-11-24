// Tipos do que cada tool devolve para a UI (inferidos das tools do servidor)
import type { InferToolInput, InferToolOutput } from "ai";
import type { QueryStats } from "../../lib/clickhouse/run-query.ts";
import type { Filters } from "../../lib/queries/filters.ts";
import type { GameDetail, GameSummary } from "../../lib/queries/games.ts";
import type { compareScatterTool } from "../../lib/tools/compare-scatter.ts";
import type { rankByTool } from "../../lib/tools/rank-by.ts";
import type { RunQueryOutput, SqlChart } from "../../lib/tools/run-query.ts";
import type { searchGamesTool } from "../../lib/tools/search-games.ts";
import type { showGameTool } from "../../lib/tools/show-game.ts";
import type { trendOverTimeTool } from "../../lib/tools/trend-over-time.ts";

export type RankOutput = InferToolOutput<typeof rankByTool>;
export type TrendOutput = InferToolOutput<typeof trendOverTimeTool>;
export type ScatterOutput = InferToolOutput<typeof compareScatterTool>;
export type SearchOutput = InferToolOutput<typeof searchGamesTool>;
export type GameShowcaseOutput = InferToolOutput<typeof showGameTool>;
export type SearchInput = InferToolInput<typeof searchGamesTool>;

export type {
  Filters,
  GameDetail,
  GameSummary,
  QueryStats,
  RunQueryOutput,
  SqlChart,
};
