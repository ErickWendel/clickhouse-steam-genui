import { tool } from "ai";
import { z } from "zod";
import type { TrendOutput } from "./outputs.ts";
// import { config } from "../../config.ts";
// import { DIMENSIONS, METRICS, metricKeys } from "../queries/catalog.ts";
// import { filtersSchema } from "../queries/filters.ts";
// import { trendOverTime } from "../queries/trend.ts";
// import { summarizeForModel } from "./model-output.ts";

// TODO 1: schema de entrada (zod):
//   - title: string
//   - metric: z.enum(metricKeys)
//   - seriesBy: "genre" | "tag" | "category" | "publisher" | "developer" | "platform" (opcional)
//       -> quebra em uma linha por gênero/tag...; omitido = uma linha só
//   - seriesLimit: inteiro de 2 até config.queries.maxTrendSeries, default 4
//   - variant: "line" | "area" | "stacked-area", default "line"
//   - filters: filtersSchema.optional()
//   + .refine(): "stacked-area" só faz sentido com seriesBy
// (.loose() só para o template compilar antes de você escrever o schema)
export const trendOverTimeInput = z.object({}).loose();

export type TrendOverTimeInput = z.infer<typeof trendOverTimeInput>;

export const trendOverTimeTool = tool({
  description:
    "Evolução ano a ano de uma métrica (lançamentos, donos, receita, avaliação...), opcionalmente uma linha por gênero/tag/plataforma. Renderiza linha ou área.",
  inputSchema: trendOverTimeInput,
  // TODO 2: execute -> trendOverTime({ ...input, signal: abortSignal }) e devolva:
  //   { ...result, title, variant, seriesBy, metric,
  //     seriesLabel: seriesBy ? DIMENSIONS[seriesBy].label : undefined,
  //     metricLabel: METRICS[metric].label, filters: input.filters ?? {} }
  execute: async (_input, _options): Promise<TrendOutput> => {
    throw new Error(
      "TODO: implementar trend_over_time (lib/tools/trend-over-time.ts)",
    );
  },
  // TODO 3: toModelOutput: ({ output }) => summarizeForModel(output, 3)
});
