import { tool } from "ai";
import { z } from "zod";
import type { RankOutput } from "./outputs.ts";
// import { config } from "../../config.ts";
// import { DIMENSIONS, METRICS, dimensionKeys, metricKeys } from "../queries/catalog.ts";
// import { filtersSchema } from "../queries/filters.ts";
// import { rankBy } from "../queries/rank.ts";
// import { summarizeForModel } from "./model-output.ts";

// TODO 1: schema de entrada (zod). O modelo só pode escolher valores fechados:
//   - title: string (título curto, no idioma da resposta)
//   - dimension: z.enum(dimensionKeys)  -> o que vai em cada barra
//   - metric: z.enum(metricKeys)        -> como medir/ordenar
//   - limit: inteiro de 1 até config.queries.maxRankItems, default 10
//   - variant: "bar" | "horizontal-bar" | "pie", default "bar"
//   - filters: filtersSchema.optional()
//   + .refine(): pizza aceita no máximo config.queries.maxPieSlices fatias
//     (mensagem de erro mencionando "pizza": o modelo lê e se corrige)
// Use .describe() em cada campo: é a "documentação" que o modelo lê.
// (.loose() só para o template compilar antes de você escrever o schema)
export const rankByInput = z.object({}).loose();

export type RankByInput = z.infer<typeof rankByInput>;

export const rankByTool = tool({
  description:
    "Ranking (top N) de gêneros, tags, categorias, publishers, desenvolvedoras, anos, plataformas ou jogos por uma métrica. Renderiza barras ou pizza.",
  inputSchema: rankByInput,
  // TODO 2: execute -> chame rankBy({ ...input, signal: abortSignal }) e devolva para a UI:
  //   { ...result, title, variant, dimension, metric,
  //     dimensionLabel: DIMENSIONS[dimension].label, metricLabel: METRICS[metric].label,
  //     filters: input.filters ?? {} }
  //   (o abortSignal do 2º argumento faz o botão "parar" cancelar a query no ClickHouse)
  execute: async (_input, _options): Promise<RankOutput> => {
    throw new Error("TODO: implementar rank_by (lib/tools/rank-by.ts)");
  },
  // TODO 3: toModelOutput -> a UI recebe todas as linhas; o modelo só um resumo:
  //   toModelOutput: ({ output }) => summarizeForModel(output),
});
