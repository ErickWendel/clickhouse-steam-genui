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
    title: z
      .string()
      .describe("Título curto do gráfico, no idioma da resposta"),
    dimension: z.enum(dimensionKeys).describe("O que vai em cada barra"),
    metric: z.enum(metricKeys).describe("Como ordenar/medir"),
    limit: z.number().int().min(1).max(config.queries.maxRankItems).default(10),
    variant: z
      .enum(["bar", "horizontal-bar", "pie"])
      .default("bar")
      .describe(
        "pie só para composição com poucas fatias; horizontal-bar para nomes longos",
      ),
    filters: filtersSchema.optional(),
  })
  .refine(
    (input) =>
      input.variant !== "pie" || input.limit <= config.queries.maxPieSlices,
    {
      message: `Gráfico de pizza aceita no máximo ${config.queries.maxPieSlices} fatias. Use bar ou reduza o limit.`,
      path: ["limit"],
    },
  );

export type RankByInput = z.infer<typeof rankByInput>;

export const rankByTool = tool({
  description:
    "Ranking (top N) de gêneros, tags, categorias, publishers, desenvolvedoras, anos ou jogos por uma métrica. Renderiza barras ou pizza.",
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
