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

export const SqlChart = ({
  chart,
  columns,
  rows,
}: {
  chart: SqlChartSpec;
  columns: string[];
  rows: Row[];
}) => {
  const { fmt } = useI18n();
  const formatCompact = fmt.compact;
  const spec = validate(chart, columns, rows);
  if (!spec) return null;

  const config: ChartConfig = Object.fromEntries(
    spec.y.map((col, i) => [col, { label: col, color: chartColor(i) }]),
  );
  const legend =
    spec.y.length > 1 ? <ChartLegend content={<ChartLegendContent />} /> : null;

  const chartByType = {
    bar: (
      <BarChart data={rows}>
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
      <BarChart data={rows} layout="vertical">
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
          <Bar key={col} dataKey={col} fill={chartColor(i)} radius={4} />
        ))}
      </BarChart>
    ),
    line: (
      <LineChart data={rows}>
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
      <AreaChart data={rows}>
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
        <Pie data={rows} dataKey={spec.y[0]} nameKey={spec.x} innerRadius={60}>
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
    <ChartContainer config={config} className="mb-3 aspect-auto h-80 w-full">
      {chartByType[spec.type]}
    </ChartContainer>
  );
};
