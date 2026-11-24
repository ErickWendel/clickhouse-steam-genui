import { config } from "../../config.ts";
import { runQuery } from "../clickhouse/run-query.ts";
import { DIMENSIONS, METRICS, type Dimension, type Metric } from "./catalog.ts";
import { buildWhere, type Filters } from "./filters.ts";

export type TrendPoint = { year: number } & Record<string, number>;

type TrendInput = {
  metric: Metric;
  // quebra a linha em várias séries, ex: uma por gênero
  seriesBy?: Exclude<Dimension, "year" | "game">;
  seriesLimit?: number;
  filters?: Filters;
  signal?: AbortSignal;
};

type Row = { year: number; series: string; value: number };

// Métrica ano a ano, opcionalmente uma série por gênero/tag/categoria
export const trendOverTime = async ({
  metric,
  seriesBy,
  seriesLimit = 4,
  filters,
  signal,
}: TrendInput) => {
  const { where, params } = buildWhere(filters);
  const metricSql = METRICS[metric].sql;

  const sql = seriesBy
    ? `
SELECT release_year AS year, ${DIMENSIONS[seriesBy].sql} AS series, ${metricSql} AS value
FROM games
${where}
GROUP BY year, series
HAVING series IN (
  -- só as séries mais relevantes no período inteiro
  SELECT ${DIMENSIONS[seriesBy].sql} AS s FROM games ${where}
  GROUP BY s ORDER BY ${metricSql} DESC LIMIT {seriesLimit:UInt8}
)
ORDER BY year`
    : `
SELECT release_year AS year, 'total' AS series, ${metricSql} AS value
FROM games
${where}
GROUP BY year
ORDER BY year`;

  const result = await runQuery<Row>({
    sql,
    params: {
      ...params,
      seriesLimit: Math.min(seriesLimit, config.queries.maxTrendSeries),
    },
    signal,
  });

  return {
    ...result,
    rows: pivot(result.rows),
    series: [...new Set(result.rows.map((r) => r.series))],
  };
};

// [{year, series, value}] -> [{year: 2020, Action: 10, RPG: 4}] (formato que o gráfico espera)
const pivot = (rows: Row[]) => {
  const byYear = new Map<number, TrendPoint>();
  for (const { year, series, value } of rows) {
    const point = byYear.get(year) ?? ({ year } as TrendPoint);
    point[series] = value;
    byYear.set(year, point);
  }
  return [...byYear.values()];
};
