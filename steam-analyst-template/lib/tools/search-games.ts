import { tool } from "ai";
import { z } from "zod";
import type { SearchOutput } from "./outputs.ts";
// import { config } from "../../config.ts";
// import { gameFieldKeys } from "../queries/catalog.ts";
// import { filtersSchema } from "../queries/filters.ts";
// import { searchGames } from "../queries/games.ts";

// TODO 1: schema de entrada (zod):
//   - title: string
//   - sortBy: z.enum(gameFieldKeys), default "reviews" (sempre do maior para o menor)
//   - limit: inteiro de 1 até config.queries.maxGames, default 12
//   - filters: filtersSchema.optional()
// (.loose() só para o template compilar antes de você escrever o schema)
export const searchGamesInput = z.object({}).loose();

export type SearchGamesInput = z.infer<typeof searchGamesInput>;

export const searchGamesTool = tool({
  description:
    "Busca jogos específicos com filtros combinados (preço, gênero, tag, plataforma, ano...). Renderiza uma grade de cards com capa.",
  inputSchema: searchGamesInput,
  // TODO 2: execute -> searchGames({ ...input, signal: abortSignal }) e devolva { ...result, title }
  execute: async (_input, _options): Promise<SearchOutput> => {
    throw new Error(
      "TODO: implementar search_games (lib/tools/search-games.ts)",
    );
  },
  // TODO 3: toModelOutput -> só os 5 primeiros jogos, com os campos essenciais:
  //   { type: "json", value: { title, totalRows,
  //     games: rows.slice(0, 5).map(({ name, price, rating, release_year }) => ({ name, price, rating, release_year })),
  //     note: "O usuário já está vendo os cards. Comente em 1-2 frases." } }
});
