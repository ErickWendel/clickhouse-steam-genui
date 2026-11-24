import { tool } from "ai";
import { z } from "zod";
import type { SearchOutput } from "./outputs.ts";
import { config } from "../../config.ts";
import { gameFieldKeys } from "../queries/catalog.ts";
import { filtersSchema } from "../queries/filters.ts";
import { searchGames } from "../queries/games.ts";

export const searchGamesInput = z.object({
  title: z.string().describe("Título curto da busca, no idioma da resposta"),
  sortBy: z
    .enum(gameFieldKeys)
    .default("reviews")
    .describe("Ordenação (sempre do maior para o menor)"),
  limit: z.number().int().min(1).max(config.queries.maxGames).default(12),
  filters: filtersSchema.optional(),
});

export type SearchGamesInput = z.infer<typeof searchGamesInput>;

export const searchGamesTool = tool({
  description:
    "Busca jogos específicos com filtros combinados (preço, gênero, tag, plataforma, ano...). Renderiza uma grade de cards com capa.",
  inputSchema: searchGamesInput,
  execute: async (input, { abortSignal }): Promise<SearchOutput> => {
    const result = await searchGames({ ...input, signal: abortSignal });
    return { ...result, title: input.title };
  },
  toModelOutput: ({ output }) => ({
    type: "json",
    value: {
      title: output.title,
      totalRows: output.rows.length,
      games: output.rows
        .slice(0, 5)
        .map(({ name, price, rating, release_year }) => ({
          name,
          price,
          rating,
          release_year,
        })),
      note: "O usuário já está vendo os cards. Comente em 1-2 frases.",
    },
  }),
});
