import type { JSONValue } from "ai";
import type { QueryStats } from "../clickhouse/run-query.ts";

type Summarizable = {
  title: string;
  rows: object[];
  stats: QueryStats;
};

// A UI recebe todas as linhas; o modelo recebe só este resumo.
// Menos tokens, mais rápido e menos chance de o modelo inventar números.
export const summarizeForModel = (
  { title, rows, stats }: Summarizable,
  sampleSize = 5,
) => ({
  type: "json" as const,
  value: {
    title,
    totalRows: rows.length,
    sample: rows.slice(0, sampleSize) as JSONValue[],
    elapsedMs: stats.elapsedMs,
    readRows: stats.readRows,
    note: "O usuário já está vendo o gráfico completo. Comente os destaques em 1-3 frases, sem repetir a tabela.",
  },
});
