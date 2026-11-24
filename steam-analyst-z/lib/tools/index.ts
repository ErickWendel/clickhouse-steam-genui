import { getClickHouseMcpTools } from "../mcp/clickhouse-mcp.ts";
import { compareScatterTool } from "./compare-scatter.ts";
import { rankByTool } from "./rank-by.ts";
import { createRunQueryTool } from "./run-query.ts";
import { searchGamesTool } from "./search-games.ts";
import { trendOverTimeTool } from "./trend-over-time.ts";

// Tools semânticas (queries prontas e seguras) + tools do MCP para perguntas abertas.
// O nome de cada tool é o mesmo do componente registrado na UI (components/tools/tool-uis.tsx)
export const createTools = async () => {
  const mcp = await getClickHouseMcpTools();
  return {
    rank_by: rankByTool,
    trend_over_time: trendOverTimeTool,
    compare_scatter: compareScatterTool,
    search_games: searchGamesTool,
    list_tables: mcp.listTables,
    // estado novo a cada mensagem: o limite de falhas é por resposta
    run_query: createRunQueryTool(mcp.runQuery, { failures: 0 }),
  };
};
