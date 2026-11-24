import { tool } from "ai";
import { z } from "zod";
import { describeSchema } from "../queries/schema.ts";

export const describeSchemaInput = z.object({
  tables: z
    .array(z.string())
    .optional()
    .describe("Opcional: só estas tabelas. Omita para ver todas"),
});

// Substitui o list_tables do MCP: além das colunas, entrega os COMMENTs do banco,
// como as tabelas se ligam (chaves de JOIN) e as regras de SQL do ClickHouse
export const describeSchemaTool = tool({
  description:
    "Mostra as tabelas do banco (games, game_tags, game_packages, companies, tag_pairs), colunas com descrição, as chaves de JOIN e dicas de SQL do ClickHouse. Chame ANTES de escrever SQL no run_query.",
  inputSchema: describeSchemaInput,
  execute: async ({ tables }, { abortSignal }) =>
    describeSchema({ tables, signal: abortSignal }),
  // o modelo recebe um texto compacto, uma linha por tabela (menos tokens que JSON)
  toModelOutput: ({ output }) => ({
    type: "text",
    value: [
      "TABELAS (banco steam):",
      ...output.tables.map(
        (table) =>
          `- ${table.name} (${table.rows ?? "?"} linhas)${table.comment ? `: ${table.comment}` : ""}\n  ${table.columns
            .map(
              (c) =>
                `${c.name} ${c.type}${c.comment ? ` -- ${c.comment}` : ""}`,
            )
            .join("\n  ")}`,
      ),
      "JOINS:",
      ...output.relations.map((r) => `- ${r.from} -> ${r.to}: ${r.how}`),
      "REGRAS:",
      ...output.rules.map((rule) => `- ${rule}`),
    ].join("\n"),
  }),
});
