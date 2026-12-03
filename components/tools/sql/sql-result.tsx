"use client";

import { TableIcon } from "lucide-react";
import { useI18n } from "@/components/i18n/locale-provider";
import { ToolCard } from "../tool-card";
import type { RunQueryOutput } from "../types";
import { SqlAttempt } from "./sql-attempt";
import { SqlChart } from "./sql-chart";

export const SqlResult = ({ output }: { output: RunQueryOutput }) => {
  const { t, fmt } = useI18n();
  if (!output.ok) return <SqlAttempt output={output} />;

  // long numbers (59.9900016784668) become 59,99 / 59.99 depending on the language
  const formatCell = (cell: unknown) =>
    typeof cell === "number" ? fmt.number(cell) : String(cell);

  // [["Palworld", 22.4], ...] -> [{ name: "Palworld", price: 22.4 }, ...] (Recharts format)
  const rows = output.rows.map((row) =>
    Object.fromEntries(output.columns.map((col, i) => [col, row[i]])),
  );
  const badge =
    output.attempt > 1
      ? t.sql.fixedOnAttempt(output.attempt)
      : `${t.sql.viaMcp} · ${output.chart.type}`;

  return (
    <ToolCard title={output.title} badge={badge} sql={output.sql}>
      <SqlChart
        title={output.title}
        chart={output.chart}
        columns={output.columns}
        rows={rows}
      />
      <details className="group" open={output.chart.type === "table"}>
        <summary className="text-muted-foreground hover:text-foreground flex cursor-pointer list-none items-center gap-1.5 text-xs select-none">
          <TableIcon className="size-3.5" />
          {output.rows.length} {t.sql.rows} ·{" "}
          <span className="group-open:hidden">{t.sql.showTable}</span>
          <span className="hidden group-open:inline">{t.sql.hideTable}</span>
        </summary>
        <div className="mt-2 max-h-80 overflow-auto rounded-md border">
          <table className="w-full text-xs">
            <thead className="bg-muted sticky top-0">
              <tr>
                {output.columns.map((column) => (
                  <th
                    key={column}
                    className="px-2 py-1.5 text-left font-medium"
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {output.rows.slice(0, 200).map((row, i) => (
                <tr key={i} className="border-t">
                  {row.map((cell, j) => (
                    <td
                      key={j}
                      className={
                        typeof cell === "number"
                          ? "px-2 py-1 text-right tabular-nums"
                          : "px-2 py-1"
                      }
                    >
                      {formatCell(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </ToolCard>
  );
};
