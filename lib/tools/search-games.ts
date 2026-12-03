import { tool } from "ai";
import { z } from "zod";
import type { SearchOutput } from "./outputs.ts";
import { config } from "../../config.ts";
import { gameFieldKeys } from "../queries/catalog.ts";
import { filtersSchema } from "../queries/filters.ts";
import { searchGames } from "../queries/games.ts";

export const searchGamesInput = z.object({
  title: z.string().describe("Short search title, in the response language"),
  sortBy: z
    .enum(gameFieldKeys)
    .default("reviews")
    .describe("Sorting (always highest to lowest)"),
  limit: z.number().int().min(1).max(config.queries.maxGames).default(12),
  filters: filtersSchema.optional(),
});

export type SearchGamesInput = z.infer<typeof searchGamesInput>;

export const searchGamesTool = tool({
  description:
    "Searches specific games with combined filters (price, genre, tag, platform, year...). Renders a grid of cards with cover art.",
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
      note: "The user is already seeing the cards. Comment in 1-2 sentences.",
    },
  }),
});
