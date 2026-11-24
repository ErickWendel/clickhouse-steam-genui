import { getClickHouseMcpTools } from "../mcp/clickhouse-mcp.ts";
import { compareScatterTool } from "./compare-scatter.ts";
import { describeSchemaTool } from "./describe-schema.ts";
import { rankByTool } from "./rank-by.ts";
import { createRunQueryTool } from "./run-query.ts";
import { searchGamesTool } from "./search-games.ts";
import { showGameTool } from "./show-game.ts";
import { suggestNextStepsTool } from "./suggest-next-steps.ts";
import { trendOverTimeTool } from "./trend-over-time.ts";

// Tools semânticas (queries prontas e seguras) + tools do MCP para perguntas abertas.
// O nome de cada tool é o mesmo do componente registrado na UI (components/tools/toolkit.tsx)
export const createTools = async () => {
  const mcp = await getClickHouseMcpTools();
  return {
    rank_by: rankByTool,
    trend_over_time: trendOverTimeTool,
    compare_scatter: compareScatterTool,
    search_games: searchGamesTool,
    show_game: showGameTool,
    // schema + chaves de JOIN, lido dos COMMENTs do próprio ClickHouse
    describe_schema: describeSchemaTool,
    // estado novo a cada mensagem: o limite de falhas é por resposta
    run_query: createRunQueryTool(mcp.runQuery, { failures: 0 }),
    // botões de próximos passos + pergunta de sim/não (sempre por último)
    suggest_next_steps: suggestNextStepsTool,
  };
};
