import { tool } from "ai";
import { z } from "zod";
import type { ScatterOutput } from "./outputs.ts";
// import { GAME_FIELDS, gameFieldKeys } from "../queries/catalog.ts";
// import { filtersSchema } from "../queries/filters.ts";
// import { compareScatter } from "../queries/scatter.ts";
// import { summarizeForModel } from "./model-output.ts";

// TODO 1: schema de entrada (zod):
//   - title: string
//   - x, y: z.enum(gameFieldKeys)   -> eixos (ex: price x rating)
//   - size: z.enum(gameFieldKeys), default "reviews" (tamanho da bolha no variant bubble)
//   - variant: "scatter" | "bubble", default "scatter"
//   - filters: filtersSchema.optional()
//   + .refine(): x e y precisam ser campos diferentes
// (.loose() só para o template compilar antes de você escrever o schema)
export const compareScatterInput = z.object({}).loose();

export type CompareScatterInput = z.infer<typeof compareScatterInput>;

export const compareScatterTool = tool({
  description:
    "Compara jogos em dois eixos (ex: preço x avaliação). Um ponto por jogo, amostrado no banco. Renderiza scatter ou bolhas.",
  inputSchema: compareScatterInput,
  // TODO 2: execute -> compareScatter({ ...input, signal: abortSignal }) e devolva:
  //   { ...result, title, variant, x, y, size,
  //     xLabel: GAME_FIELDS[x].label, yLabel: GAME_FIELDS[y].label, sizeLabel: GAME_FIELDS[size].label }
  execute: async (_input, _options): Promise<ScatterOutput> => {
    throw new Error(
      "TODO: implementar compare_scatter (lib/tools/compare-scatter.ts)",
    );
  },
  // TODO 3: toModelOutput -> nenhum ponto vai para o modelo, só o resumo e as médias:
  //   const summary = summarizeForModel(output, 0)
  //   const avg = (key: "x" | "y") => output.rows.reduce((sum, row) => sum + row[key], 0) / (output.rows.length || 1)
  //   return { ...summary, value: { ...summary.value, avgX: avg("x"), avgY: avg("y") } }
});
