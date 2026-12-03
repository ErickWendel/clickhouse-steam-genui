import { tool } from "ai";
import { z } from "zod";
import type { RankOutput } from "./outputs.ts";
import { config } from "../../config.ts";
import {
  DIMENSIONS,
  METRICS,
  dimensionKeys,
  metricKeys,
} from "../queries/catalog.ts";
import { filtersSchema } from "../queries/filters.ts";
import { rankBy } from "../queries/rank.ts";
import { summarizeForModel } from "./model-output.ts";

export const rankByInput = z
  .object({
    title: z.string().describe("Short chart title, in the response language"),
    dimension: z.enum(dimensionKeys).describe("What goes in each bar"),
    metric: z.enum(metricKeys).describe("How to sort/measure"),
    limit: z.number().int().min(1).max(config.queries.maxRankItems).default(10),
    variant: z
      .enum(["bar", "horizontal-bar", "pie"])
      .default("bar")
      .describe(
        "pie only for composition with few slices; horizontal-bar for long names",
      ),
    filters: filtersSchema.optional(),
  })
  .refine(
    (input) =>
      input.variant !== "pie" || input.limit <= config.queries.maxPieSlices,
    {
      message: `A pie chart accepts at most ${config.queries.maxPieSlices} slices. Use bar or lower the limit.`,
      path: ["limit"],
    },
  );

export type RankByInput = z.infer<typeof rankByInput>;

export const rankByTool = tool({
  description:
    "Ranking (top N) of genres, tags, categories, publishers, developers, years or games by a metric. Renders bars or a pie.",
  inputSchema: rankByInput,
  execute: async (input, { abortSignal }): Promise<RankOutput> => {
    const result = await rankBy({ ...input, signal: abortSignal });
    return {
      ...result,
      title: input.title,
      variant: input.variant,
      dimension: input.dimension,
      metric: input.metric,
      dimensionLabel: DIMENSIONS[input.dimension].label,
      metricLabel: METRICS[input.metric].label,
      filters: input.filters ?? {},
    };
  },
  toModelOutput: ({ output }) => summarizeForModel(output),
});
