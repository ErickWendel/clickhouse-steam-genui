import { tool } from "ai";
import { z } from "zod";
import type { TrendOutput } from "./outputs.ts";
import { config } from "../../config.ts";
import { DIMENSIONS, METRICS, metricKeys } from "../queries/catalog.ts";
import { filtersSchema } from "../queries/filters.ts";
import { trendOverTime } from "../queries/trend.ts";
import { summarizeForModel } from "./model-output.ts";

export const trendOverTimeInput = z
  .object({
    title: z
      .string()
      .describe("Título curto do gráfico, no idioma da resposta"),
    metric: z.enum(metricKeys),
    seriesBy: z
      .enum(["genre", "tag", "category", "publisher", "developer", "platform"])
      .optional()
      .describe(
        "Quebra em uma linha por gênero/tag... Omita para uma linha só",
      ),
    seriesLimit: z
      .number()
      .int()
      .min(2)
      .max(config.queries.maxTrendSeries)
      .default(4),
    variant: z
      .enum(["line", "area", "stacked-area"])
      .default("line")
      .describe("stacked-area só faz sentido com seriesBy"),
    filters: filtersSchema.optional(),
  })
  .refine((input) => input.variant !== "stacked-area" || input.seriesBy, {
    message:
      "stacked-area precisa de seriesBy. Use line ou area para uma série só.",
    path: ["variant"],
  });

export type TrendOverTimeInput = z.infer<typeof trendOverTimeInput>;

export const trendOverTimeTool = tool({
  description:
    "Evolução ano a ano de uma métrica (lançamentos, donos, avaliação...), opcionalmente uma linha por gênero/tag. Renderiza linha ou área.",
  inputSchema: trendOverTimeInput,
  execute: async (input, { abortSignal }): Promise<TrendOutput> => {
    const result = await trendOverTime({ ...input, signal: abortSignal });
    return {
      ...result,
      title: input.title,
      variant: input.variant,
      seriesBy: input.seriesBy,
      metric: input.metric,
      seriesLabel: input.seriesBy
        ? DIMENSIONS[input.seriesBy].label
        : undefined,
      metricLabel: METRICS[input.metric].label,
      filters: input.filters ?? {},
    };
  },
  toModelOutput: ({ output }) => summarizeForModel(output, 3),
});
