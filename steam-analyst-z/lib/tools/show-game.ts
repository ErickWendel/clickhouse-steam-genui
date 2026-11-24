import { tool } from "ai";
import { z } from "zod";
import type { GameShowcaseOutput } from "./outputs.ts";
import { gameFieldKeys } from "../queries/catalog.ts";
import { filtersSchema } from "../queries/filters.ts";
import { findGame } from "../queries/games.ts";

export const showGameInput = z
  .object({
    title: z.string().describe("Título curto do card, no idioma da resposta"),
    name: z
      .string()
      .optional()
      .describe(
        'Nome (ou parte do nome) do jogo, ex: "Terraria", "elden ring"',
      ),
    sortBy: z
      .enum(gameFieldKeys)
      .optional()
      .describe(
        'Sem nome: mostra o 1º colocado deste critério (ex: revenue para "o jogo com maior receita")',
      ),
    filters: filtersSchema.optional(),
  })
  .refine((input) => input.name || input.sortBy, {
    message:
      "Informe name (jogo específico) ou sortBy (o 1º colocado de um critério)",
    path: ["name"],
  });

export type ShowGameInput = z.infer<typeof showGameInput>;

export const showGameTool = tool({
  description:
    'Mostra a ficha de UM jogo: quando o usuário pergunta por um jogo específico ("fale sobre Terraria") ou por um único vencedor ("qual jogo teve mais receita?"). Não use para listas ou rankings.',
  inputSchema: showGameInput,
  execute: async (input, { abortSignal }): Promise<GameShowcaseOutput> => {
    const result = await findGame({ ...input, signal: abortSignal });
    return { ...result, title: input.title, game: result.rows[0] ?? null };
  },
  toModelOutput: ({ output }) => {
    const game = output.game;
    if (!game)
      return {
        type: "text",
        value: "Nenhum jogo encontrado. Peça ao usuário para conferir o nome.",
      };
    return {
      type: "json",
      value: {
        name: game.name,
        release_year: game.release_year,
        price: game.price,
        is_free: game.is_free,
        rating: game.rating,
        total_reviews: game.total_reviews,
        est_revenue: Math.round(game.est_revenue),
        genres: game.genres,
        developers: game.developers,
        note: "O usuário já está vendo a ficha do jogo. Comente em 1-3 frases. Receita é estimativa (Boxleiter: reviews × 30 × preço).",
      },
    };
  },
});
