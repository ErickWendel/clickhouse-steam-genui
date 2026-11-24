import { tool } from "ai";
import { z } from "zod";
import type { GameShowcaseOutput } from "./outputs.ts";
// import { gameFieldKeys } from "../queries/catalog.ts";
// import { filtersSchema } from "../queries/filters.ts";
// import { findGame } from "../queries/games.ts";

// TODO 1: schema de entrada (zod):
//   - title: string
//   - name: string opcional  -> jogo específico ("fale sobre Terraria")
//   - sortBy: z.enum(gameFieldKeys) opcional -> sem nome, o 1º colocado ("o jogo com maior receita")
//   - filters: filtersSchema.optional()
//   + .refine(): precisa de name OU sortBy
// (.loose() só para o template compilar antes de você escrever o schema)
export const showGameInput = z.object({}).loose();

export type ShowGameInput = z.infer<typeof showGameInput>;

export const showGameTool = tool({
  description:
    'Mostra a ficha de UM jogo: quando o usuário pergunta por um jogo específico ("fale sobre Terraria") ou por um único vencedor ("qual jogo teve mais receita?"). Não use para listas ou rankings.',
  inputSchema: showGameInput,
  // TODO 2: execute -> findGame({ ...input, signal: abortSignal }) e devolva
  //   { ...result, title, game: result.rows[0] ?? null }
  execute: async (_input, _options): Promise<GameShowcaseOutput> => {
    throw new Error("TODO: implementar show_game (lib/tools/show-game.ts)");
  },
  // TODO 3: toModelOutput -> se não achou, um texto pedindo para conferir o nome;
  //   senão, só os campos que o modelo precisa comentar (name, release_year, price, is_free,
  //   rating, total_reviews, est_revenue arredondado, genres, developers) + uma note dizendo
  //   que a receita é estimativa (Boxleiter: reviews × 30 × preço)
});
