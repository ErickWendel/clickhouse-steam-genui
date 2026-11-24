import { z } from "zod";

// Filtros compartilhados por todas as tools e pelo drilldown
export const filtersSchema = z
  .object({
    genre: z
      .string()
      .optional()
      .describe('Gênero da Steam, ex: "Action", "RPG", "Indie"'),
    tag: z
      .string()
      .optional()
      .describe(
        'Tag da comunidade, ex: "Rogue-like", "Pixel Graphics", "Co-op", "Souls-like"',
      ),
    category: z
      .string()
      .optional()
      .describe('Categoria da Steam, ex: "Single-player", "Online Co-op"'),
    publisher: z.string().optional(),
    developer: z.string().optional(),
    yearFrom: z
      .number()
      .int()
      .min(1997)
      .max(2030)
      .optional()
      .describe("Ano de lançamento inicial"),
    yearTo: z
      .number()
      .int()
      .min(1997)
      .max(2030)
      .optional()
      .describe("Ano de lançamento final"),
    minPrice: z.number().min(0).optional().describe("Preço mínimo em US$"),
    maxPrice: z.number().min(0).optional().describe("Preço máximo em US$"),
    minReviews: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Mínimo de reviews para entrar"),
    platform: z.enum(["windows", "mac", "linux"]).optional(),
    freeOnly: z.boolean().optional().describe("Só jogos gratuitos"),
  })
  .describe("Filtros opcionais");

export type Filters = z.infer<typeof filtersSchema>;

// comparação tolerante: ignora maiúsculas e pontuação ("roguelike" encontra "Rogue-like")
const normalize = (sql: string) =>
  `replaceRegexpAll(lower(${sql}), '[^a-z0-9]', '')`;
const arrayMatch = (column: string, param: string) =>
  `arrayExists(x -> ${normalize("x")} = ${normalize(`{${param}:String}`)}, ${column})`;

// Transforma os filtros em cláusulas WHERE com parâmetros tipados ({nome:Tipo})
export const buildWhere = (filters: Filters = {}, extra: string[] = []) => {
  const clauses = [...extra];
  const params: Record<string, unknown> = {};
  const add = (clause: string, key: string, value: unknown) => {
    clauses.push(clause);
    params[key] = value;
  };

  if (filters.genre) add(arrayMatch("genres", "genre"), "genre", filters.genre);
  if (filters.tag) add(arrayMatch("tags", "tag"), "tag", filters.tag);
  if (filters.category)
    add(arrayMatch("categories", "category"), "category", filters.category);
  if (filters.publisher)
    add(arrayMatch("publishers", "publisher"), "publisher", filters.publisher);
  if (filters.developer)
    add(arrayMatch("developers", "developer"), "developer", filters.developer);
  if (filters.yearFrom)
    add("release_year >= {yearFrom:UInt16}", "yearFrom", filters.yearFrom);
  if (filters.yearTo)
    add("release_year <= {yearTo:UInt16}", "yearTo", filters.yearTo);
  if (filters.minPrice !== undefined)
    add("price >= {minPrice:Float32}", "minPrice", filters.minPrice);
  if (filters.maxPrice !== undefined)
    add("price <= {maxPrice:Float32}", "maxPrice", filters.maxPrice);
  if (filters.minReviews)
    add(
      "total_reviews >= {minReviews:UInt32}",
      "minReviews",
      filters.minReviews,
    );
  if (filters.platform) clauses.push(filters.platform); // coluna Bool: windows | mac | linux
  if (filters.freeOnly) clauses.push("is_free");

  return {
    where: clauses.length ? `WHERE ${clauses.join("\n  AND ")}` : "",
    params,
  };
};
