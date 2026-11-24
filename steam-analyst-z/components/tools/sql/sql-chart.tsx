"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  Scatter,
  ScatterChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { useAui } from "@assistant-ui/react";
import { useI18n } from "@/components/i18n/locale-provider";
import { chartColor, shortLabel } from "../format";
import type { SqlChart as SqlChartSpec } from "../types";

type Row = Record<string, unknown>;
type Drawable = Omit<SqlChartSpec, "type"> & {
  type: Exclude<SqlChartSpec["type"], "table">;
};

// O modelo escolheu o gráfico, mas quem garante que dá para desenhar é a UI:
// colunas inexistentes ou não numéricas -> undefined (fica só a tabela)
const validate = (
  chart: SqlChartSpec,
  columns: string[],
  rows: Row[],
): Drawable | undefined => {
  if (chart.type === "table" || rows.length === 0 || !columns.includes(chart.x))
    return undefined;
  const y = chart.y.filter(
    (col) =>
      columns.includes(col) &&
      rows.every((row) => typeof row[col] === "number"),
  );
  if (!y.length) return undefined;
  if (chart.type === "pie" && rows.length > 8)
    return { ...chart, type: "bar", y };
  return { ...chart, type: chart.type, y };
};

const MAX_SERIES = 6;

// Formato longo -> largo: [{ano, publisher, jogos}] vira [{ano, Ubisoft: 3, EA: 5}]
// (uma linha/barra por publisher). Mantém só as séries com maior total.
const pivotSeries = (rows: Row[], x: string, series: string, y: string) => {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const key = String(row[series]);
    totals.set(key, (totals.get(key) ?? 0) + Number(row[y] ?? 0));
  }
  const keep = [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_SERIES)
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

export const SqlChart = ({
  title,
  chart,
  columns,
  rows,
}: {
  title: string;
  chart: SqlChartSpec;
  columns: string[];
  rows: Row[];
}) => {
  const { t, fmt } = useI18n();
  const aui = useAui();
  const formatCompact = fmt.compact;
  const validated = validate(chart, columns, rows);
  if (!validated) return null;

  const pivoted =
    validated.series &&
    columns.includes(validated.series) &&
    validated.type !== "pie" &&
    validated.type !== "scatter"
      ? pivotSeries(rows, validated.x, validated.series, validated.y[0])
      : undefined;
  const spec = pivoted ? { ...validated, y: pivoted.y } : validated;
  rows = pivoted?.rows ?? rows;

  // SQL livre não tem um drill-down pronto: o clique vira uma pergunta para o agente
  const askAgent = (value: unknown) => {
    if (value === undefined || value === null) return;
    // estamos dentro de uma mensagem: aui.composer() seria o compositor de EDIÇÃO dela.
    // thread().append() envia uma nova mensagem do usuário na conversa
    aui.thread().append(t.sql.drillPrompt(title, spec.x, String(value)));
  };
  // o índice do item clicado funciona igual em barras verticais e horizontais
  const onChartClick = (state: { activeTooltipIndex?: unknown } | null) =>
    askAgent(rows[Number(state?.activeTooltipIndex)]?.[spec.x]);

  // a legenda/tooltip do shadcn buscam o nome na config: séries (y) e, na pizza, cada fatia (x)
  const config: ChartConfig = Object.fromEntries([
    ...spec.y.map((col, i) => [col, { label: col, color: chartColor(i) }]),
    ...(spec.type === "pie"
      ? rows.map((row, i) => [
          String(row[spec.x]),
          { label: String(row[spec.x]), color: chartColor(i) },
        ])
      : []),
  ]);
  const legend =
    spec.y.length > 1 ? <ChartLegend content={<ChartLegendContent />} /> : null;

  const chartByType = {
    bar: (
      <BarChart data={rows} className="cursor-pointer" onClick={onChartClick}>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey={spec.x}
          tickLine={false}
          interval={0}
          angle={-30}
          textAnchor="end"
          height={80}
          tickFormatter={shortLabel}
        />
        <YAxis tickFormatter={formatCompact} />
        <ChartTooltip content={<ChartTooltipContent />} />
        {legend}
        {spec.y.map((col, i) => (
          <Bar key={col} dataKey={col} fill={chartColor(i)} radius={4} />
        ))}
      </BarChart>
    ),
    "horizontal-bar": (
      <BarChart data={rows} layout="vertical" className="cursor-pointer">
        <CartesianGrid horizontal={false} />
        <XAxis type="number" tickFormatter={formatCompact} />
        <YAxis
          type="category"
          dataKey={spec.x}
          width={150}
          tickLine={false}
          tickFormatter={shortLabel}
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        {legend}
        {spec.y.map((col, i) => (
          <Bar
            key={col}
            dataKey={col}
            fill={chartColor(i)}
            radius={4}
            // barras horizontais: o clique fica na própria barra
            onClick={(entry) => askAgent((entry.payload as Row)[spec.x])}
          />
        ))}
      </BarChart>
    ),
    line: (
      <LineChart data={rows} className="cursor-pointer" onClick={onChartClick}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey={spec.x} tickLine={false} />
        <YAxis tickFormatter={formatCompact} />
        <ChartTooltip content={<ChartTooltipContent />} />
        {legend}
        {spec.y.map((col, i) => (
          <Line
            key={col}
            dataKey={col}
            type="monotone"
            stroke={chartColor(i)}
            strokeWidth={2}
            dot={false}
          />
        ))}
      </LineChart>
    ),
    area: (
      <AreaChart data={rows} className="cursor-pointer" onClick={onChartClick}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey={spec.x} tickLine={false} />
        <YAxis tickFormatter={formatCompact} />
        <ChartTooltip content={<ChartTooltipContent />} />
        {legend}
        {spec.y.map((col, i) => (
          <Area
            key={col}
            dataKey={col}
            type="monotone"
            fill={chartColor(i)}
            stroke={chartColor(i)}
            fillOpacity={0.3}
          />
        ))}
      </AreaChart>
    ),
    pie: (
      <PieChart>
        <ChartTooltip content={<ChartTooltipContent nameKey={spec.x} />} />
        <Pie
          data={rows}
          dataKey={spec.y[0]}
          nameKey={spec.x}
          innerRadius={60}
          className="cursor-pointer"
          onClick={(entry) => askAgent((entry.payload as Row)[spec.x])}
        >
          {rows.map((row, i) => (
            <Cell key={String(row[spec.x])} fill={chartColor(i)} />
          ))}
        </Pie>
        <ChartLegend content={<ChartLegendContent nameKey={spec.x} />} />
      </PieChart>
    ),
    scatter: (
      <ScatterChart>
        <CartesianGrid />
        <XAxis
          type="number"
          dataKey={spec.x}
          name={spec.x}
          tickFormatter={formatCompact}
        />
        <YAxis
          type="number"
          dataKey={spec.y[0]}
          name={spec.y[0]}
          tickFormatter={formatCompact}
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Scatter data={rows} fill={chartColor(1)} fillOpacity={0.6} />
      </ScatterChart>
    ),
  };

  return (
    <>
      <ChartContainer config={config} className="aspect-auto h-80 w-full">
        {chartByType[spec.type]}
      </ChartContainer>
      {spec.type !== "scatter" && (
        <p className="text-muted-foreground mt-1 mb-3 text-xs">
          {t.sql.clickToAsk}
        </p>
      )}
    </>
  );
};
