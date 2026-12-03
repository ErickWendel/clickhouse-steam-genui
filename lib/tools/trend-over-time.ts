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
    title: z.string().describe("Short chart title, in the response language"),
    metric: z.enum(metricKeys),
    seriesBy: z
      .enum(["genre", "tag", "category", "publisher", "developer", "platform"])
      .optional()
      .describe("Splits into one line per genre/tag... Omit for a single line"),
    seriesLimit: z
      .number()
      .int()
      .min(2)
      .max(config.queries.maxTrendSeries)
      .default(4),
    variant: z
      .enum(["line", "area", "stacked-area"])
      .default("line")
      .describe("stacked-area only makes sense with seriesBy"),
    filters: filtersSchema.optional(),
  })
  .refine((input) => input.variant !== "stacked-area" || input.seriesBy, {
    message:
      "stacked-area needs seriesBy. Use line or area for a single series.",
    path: ["variant"],
  });

export type TrendOverTimeInput = z.infer<typeof trendOverTimeInput>;

export const trendOverTimeTool = tool({
  description:
    "Year-by-year evolution of a metric (releases, owners, rating...), optionally one line per genre/tag. Renders a line or area chart.",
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
