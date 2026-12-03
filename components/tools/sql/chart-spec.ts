// Pure logic behind the free-SQL charts (no React, unit tested in tests/sql-chart.test.ts):
// make the model's chart choice drawable, split scales into two axes and turn a click into a
// drill-down request answered by ClickHouse, without the LLM.
import type { DrilldownRequest } from "../../../lib/drilldown/schema.ts";
import type { Filters } from "../../../lib/queries/filters.ts";
import type { SqlChart } from "../../../lib/tools/run-query.ts";

export type Row = Record<string, unknown>;
export type ChartType = Exclude<SqlChart["type"], "table">;
export type Drawable = Omit<SqlChart, "type"> & { type: ChartType };

export const MAX_SERIES = 6;
const MAX_PIE_SLICES = 6;
const MAX_KPI_ROWS = 4;
// beyond this ratio between the largest values, a shared axis flattens the smaller measure
const SECOND_AXIS_RATIO = 20;

const isNumeric = (rows: Row[], column: string) =>
  rows.every((row) => typeof row[column] === "number");

// [["Palworld", 22.4]] + ["name", "price"] -> [{ name: "Palworld", price: 22.4 }] (Recharts format)
export const toRows = (columns: string[], rows: unknown[][]): Row[] =>
  rows.map((row) => Object.fromEntries(columns.map((col, i) => [col, row[i]])));

// The model picks the chart; this makes sure it can be drawn, degrading to the closest
// type that fits the data instead of failing. undefined = only the table is shown.
export const resolveChart = (
  chart: SqlChart,
  columns: string[],
  rows: Row[],
): Drawable | undefined => {
  if (chart.type === "table" || rows.length === 0) return undefined;
  const type: ChartType = chart.type;
  const y = chart.y.filter(
    (col) => columns.includes(col) && isNumeric(rows, col),
  );
  const hasX = columns.includes(chart.x);
  const series =
    chart.series && columns.includes(chart.series) ? chart.series : undefined;

  if (chart.type === "kpi") {
    // headline numbers: every numeric column of up to 4 rows
    const values = y.length
      ? y
      : columns.filter((col) => col !== chart.x && isNumeric(rows, col));
    if (!values.length || rows.length > MAX_KPI_ROWS) return undefined;
    return { ...chart, type: "kpi", y: values, series };
  }
  if (!hasX || !y.length) return undefined;

  const base: Drawable = { ...chart, type, y, series };
  switch (type) {
    case "scatter":
    case "bubble": {
      if (!isNumeric(rows, chart.x)) return undefined;
      const size =
        chart.size &&
        columns.includes(chart.size) &&
        isNumeric(rows, chart.size)
          ? chart.size
          : undefined;
      if (type === "bubble" && !size)
        return { ...base, type: "scatter", size: undefined };
      return { ...base, size };
    }
    case "pie":
      // too many slices for a pie: a treemap keeps the "share of the total" reading
      return rows.length > MAX_PIE_SLICES + 2
        ? { ...base, type: "treemap" }
        : base;
    case "stacked-bar":
    case "stacked-area":
      if (!series && y.length < 2)
        return { ...base, type: type === "stacked-bar" ? "bar" : "area" };
      return base;
    case "heatmap":
      return series ? base : { ...base, type: "bar" };
    case "combo":
      return y.length >= 2 ? base : { ...base, type: "bar" };
    case "radar":
      return y.length >= 3 ? base : { ...base, type: "bar" };
    default:
      return base;
  }
};

// Long -> wide format: [{year, publisher, games}] becomes [{year, Ubisoft: 3, EA: 5}]
// (one line/bar per publisher). Keeps only the series with the highest totals.
export const pivotSeries = (
  rows: Row[],
  x: string,
  series: string,
  y: string,
  limit = MAX_SERIES,
) => {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const key = String(row[series]);
    totals.set(key, (totals.get(key) ?? 0) + Number(row[y] ?? 0));
  }
  const keep = [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([key]) => key);

  const byX = new Map<string, Row>();
  for (const row of rows) {
    const key = String(row[series]);
    if (!keep.includes(key)) continue;
    const point = byX.get(String(row[x])) ?? { [x]: row[x] };
    point[key] = row[y];
    byX.set(String(row[x]), point);
  }
  return { rows: [...byX.values()], y: keep };
};

const maxAbs = (rows: Row[], column: string) =>
  Math.max(0, ...rows.map((row) => Math.abs(Number(row[column]) || 0)));

// Which measures go on the right axis: in a combo, everything after the first;
// otherwise, measures whose scale is far from the largest one (count vs a 0-1 rating)
export const splitAxes = (
  rows: Row[],
  y: string[],
  combo = false,
): { left: string[]; right: string[] } => {
  if (y.length < 2) return { left: y, right: [] };
  if (combo) return { left: [y[0]!], right: y.slice(1) };
  const largest = Math.max(...y.map((col) => maxAbs(rows, col)));
  const right = y.filter(
    (col) => maxAbs(rows, col) * SECOND_AXIS_RATIO < largest,
  );
  return right.length === y.length
    ? { left: y, right: [] }
    : { left: y.filter((col) => !right.includes(col)), right };
};

// Heatmap cells: x × series with the value of the first measure
export const heatmapGrid = (
  rows: Row[],
  x: string,
  series: string,
  y: string,
) => {
  const xs = [...new Set(rows.map((row) => String(row[x])))];
  const ys = [...new Set(rows.map((row) => String(row[series])))];
  const cells = new Map<string, number>();
  for (const row of rows) {
    cells.set(`${row[x]}\u0000${row[series]}`, Number(row[y]));
  }
  const values = [...cells.values()].filter(Number.isFinite);
  return {
    xs,
    ys,
    value: (xValue: string, yValue: string) =>
      cells.get(`${xValue}\u0000${yValue}`),
    min: Math.min(...values),
    max: Math.max(...values),
  };
};

// Radar: one axis per measure, one polygon per item. Each measure is scaled to 0-100
// of its own max, so different units fit the same chart (the tooltip shows real values)
export const radarData = (rows: Row[], x: string, y: string[]) => {
  const items = rows.slice(0, MAX_SERIES);
  const data = y.map((measure) => {
    const max = maxAbs(items, measure) || 1;
    const point: Row = { measure };
    for (const row of items) {
      point[String(row[x])] = Math.round((Number(row[measure]) / max) * 100);
    }
    return point;
  });
  return { data, items: items.map((row) => String(row[x])) };
};

// When the model didn't say what x is, guess from the column name (en / pt / es aliases)
const GUESS: [RegExp, NonNullable<SqlChart["drilldown"]>["by"]][] = [
  [/^(name|game|title|jogo|nome|juego|titulo|título)$/i, "game"],
  [/genre|g[eê]nero|g[ée]nero/i, "genre"],
  [/^tags?$|tag_?[ab]?$/i, "tag"],
  [/categor/i, "category"],
  [/publisher|publicadora|editora|distribuidora/i, "publisher"],
  [/developer|desenvolvedora|desarrollador/i, "developer"],
  [/month|^m[eê]s$/i, "month"],
  [/year|^ano$|^año$/i, "year"],
  [/platform|plataforma/i, "platform"],
];

export const guessDrilldownBy = (column: string) =>
  GUESS.find(([pattern]) => pattern.test(column))?.[1] ?? "none";

const PLATFORMS = ["windows", "mac", "linux"] as const;

// One column value -> the filters that select its games (undefined = no safe mapping)
const filtersFor = (
  by: ReturnType<typeof guessDrilldownBy>,
  value: unknown,
  base: Filters,
): DrilldownRequest | undefined => {
  if (value === undefined || value === null || value === "") return undefined;
  const text = String(value);

  switch (by) {
    case "game":
      return { kind: "gameByName", name: text, filters: base };
    case "year": {
      const year = Number.parseInt(text, 10);
      return year >= 1997 && year <= 2030
        ? { kind: "games", filters: { ...base, yearFrom: year, yearTo: year } }
        : undefined;
    }
    case "month": {
      // 7, "7", "07" or "2024-07" -> 7
      const month = Number.parseInt(text.split("-").at(-1) ?? "", 10);
      return month >= 1 && month <= 12
        ? { kind: "games", filters: { ...base, month } }
        : undefined;
    }
    case "platform": {
      const platform = PLATFORMS.find((p) => p === text.toLowerCase());
      return platform
        ? { kind: "games", filters: { ...base, platform } }
        : undefined;
    }
    case "genre":
    case "tag":
    case "category":
    case "publisher":
    case "developer":
      return { kind: "games", filters: { ...base, [by]: text } };
    default:
      return undefined;
  }
};

// A click on an item -> a request /api/drilldown answers without the LLM.
// undefined = there's no safe mapping (the panel offers to ask the agent instead)
export const drilldownFor = (
  chart: SqlChart,
  row: Row,
): DrilldownRequest | undefined => {
  const appId = Number(row.app_id ?? row.appid ?? row.appId);
  if (Number.isInteger(appId) && appId > 0) return { kind: "game", appId };

  const by =
    chart.drilldown?.by && chart.drilldown.by !== "none"
      ? chart.drilldown.by
      : guessDrilldownBy(chart.x);
  const request = filtersFor(by, row[chart.x], chart.drilldown?.filters ?? {});
  if (request?.kind !== "games" || !chart.series) return request;

  // heatmap cell / stacked segment: the series value narrows it down too (genre × year)
  const narrowed = filtersFor(
    guessDrilldownBy(chart.series),
    row[chart.series],
    request.filters,
  );
  return narrowed?.kind === "games" ? narrowed : request;
};
