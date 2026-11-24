import { config } from "../../config.ts";
import { runQuery } from "../clickhouse/run-query.ts";
import {
  DIMENSIONS,
  METRICS,
  isAverage,
  type Dimension,
  type Metric,
} from "./catalog.ts";
import { buildWhere, type Filters } from "./filters.ts";

// app_id só vem quando a dimensão é "game" (para o clique abrir a ficha do jogo)
export type RankRow = { label: string; value: number; app_id?: number };

type RankInput = {
  dimension: Dimension;
  metric: Metric;
  limit?: number;
  filters?: Filters;
  signal?: AbortSignal;
};

// Top N de uma dimensão (gênero, tag, publisher...) por uma métrica
export const rankBy = ({
  dimension,
  metric,
  limit = 10,
  filters,
  signal,
}: RankInput) => {
  const { where, params } = buildWhere(filters);
  // médias com poucos jogos no grupo distorcem o ranking
  const minGroup =
    isAverage(metric) && dimension !== "game" ? "AND count() >= 20" : "";

  // ranking de jogos leva o app_id junto: o clique na barra abre a ficha do jogo
  const appId = dimension === "game" ? ", any(app_id) AS app_id" : "";

  const sql = `
SELECT
  ${DIMENSIONS[dimension].sql} AS label,
  ${METRICS[metric].sql} AS value${appId}
FROM games
${where}
GROUP BY label
HAVING label != '' AND value IS NOT NULL ${minGroup}
ORDER BY value DESC
LIMIT {limit:UInt8}`;

  return runQuery<RankRow>({
    sql,
    params: { ...params, limit: Math.min(limit, config.queries.maxRankItems) },
    signal,
  });
};
