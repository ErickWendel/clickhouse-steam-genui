import { tool, type JSONValue, type Tool } from "ai";
import { z } from "zod";
import { config } from "../../config.ts";

type SqlState = { failures: number };

// O modelo escreveu o SQL, então ele sabe o que cada coluna significa: ele escolhe o gráfico
export const sqlChartSchema = z
  .object({
    type: z
      .enum([
        "bar",
        "horizontal-bar",
        "line",
        "area",
        "pie",
        "scatter",
        "table",
      ])
      .describe(
        "bar/horizontal-bar: ranking (horizontal para nomes longos); line/area: evolução no tempo; pie: composição com até 6 fatias; scatter: duas medidas por item; table: o resto",
      ),
    x: z
      .string()
      .describe(
        "Coluna do eixo X / categorias (ex: name, year). No scatter, a 1ª medida",
      ),
    y: z
      .array(z.string())
      .min(1)
      .max(3)
      .describe(
        "Coluna(s) numérica(s) a desenhar. No scatter, a 2ª medida. Só junte colunas da mesma escala (nota 0-1 e receita em milhões no mesmo eixo apagam a nota): na dúvida, uma coluna só e comente a outra no texto",
      ),
    series: z
      .string()
      .optional()
      .describe(
        "Opcional: coluna que separa as séries quando o resultado vem no formato longo (ex: ano, publisher, jogos -> series: publisher). Vira uma linha/barra por valor",
      ),
  })
  .describe(
    "Como visualizar o resultado. Use os nomes/aliases de coluna do seu SELECT",
  );

export const runQueryInput = z.object({
  title: z
    .string()
    .describe("Título curto do resultado, no idioma da resposta"),
  query: z
    .string()
    .describe("Um único SELECT em SQL do ClickHouse, com aliases legíveis"),
  chart: sqlChartSchema,
});

export type SqlChart = z.infer<typeof sqlChartSchema>;

type Common = { title: string; sql: string; attempt: number; chart: SqlChart };
export type RunQueryOutput =
  | (Common & { ok: true; columns: string[]; rows: unknown[][] })
  | (Common & { ok: false; error: string; gaveUp: boolean });

type McpCallResult = {
  isError?: boolean;
  structuredContent?: unknown;
  content?: { type: string; text?: string }[];
};

const textOf = (result: McpCallResult) =>
  result.content?.find((c) => c.type === "text")?.text ?? "";

// O MCP devolve {columns, rows} como texto JSON (em structuredContent.result e em content)
const parseRows = (result: McpCallResult) => {
  const structured = result.structuredContent as
    | { result?: unknown }
    | undefined;
  const raw = structured?.result ?? structured ?? textOf(result);
  const payload = (typeof raw === "string" ? JSON.parse(raw || "{}") : raw) as {
    columns?: string[];
    rows?: unknown[][];
  };
  return { columns: payload.columns ?? [], rows: payload.rows ?? [] };
};

// O erro do ClickHouse traz o host do serviço e a versão: tiramos isso antes de
// mostrar na tela (e no vídeo) e de devolver ao modelo, que só precisa da causa
export const cleanError = (message: string) =>
  message
    .replace(/\(for url [^)]*\)/g, "")
    .replace(/\(version [^)]*\)/g, "")
    .replace(/https?:\/\/[^\s)]+/g, "<clickhouse>")
    .trim()
    .slice(0, 600);

// Envolve o run_query do MCP: conta falhas por mensagem e devolve erros úteis
// para o modelo se corrigir. Depois de N falhas, manda o modelo desistir.
export const createRunQueryTool = (
  mcpRunQuery: Tool,
  state: SqlState = { failures: 0 },
) =>
  tool({
    description: `Executa um SELECT no ClickHouse (banco "${config.clickhouse.database}") via MCP oficial. Pode usar JOIN entre games, game_tags, game_packages, companies e tag_pairs. Use quando nenhuma outra tool responder a pergunta. Chame describe_schema antes para ver colunas e chaves de JOIN. Sempre escolha como visualizar em chart.`,
    inputSchema: runQueryInput,
    execute: async (
      { query, title, chart },
      options,
    ): Promise<RunQueryOutput> => {
      const common = { title, chart, sql: query, attempt: state.failures + 1 };
      if (state.failures >= config.llm.maxSqlFailures) {
        return {
          ...common,
          ok: false,
          gaveUp: true,
          error: "Limite de tentativas atingido",
        };
      }
      try {
        // para o MCP vai só o SQL; title e chart são para a UI
        const result = (await mcpRunQuery.execute!(
          { query },
          options,
        )) as McpCallResult;
        if (result.isError) throw new Error(textOf(result));
        return { ...common, ok: true, ...parseRows(result) };
      } catch (error) {
        state.failures++;
        const message = error instanceof Error ? error.message : String(error);
        return {
          ...common,
          ok: false,
          gaveUp: false,
          error: cleanError(message),
        };
      }
    },
    toModelOutput: ({ output }) => {
      if (output.ok) {
        return {
          type: "json",
          value: {
            columns: output.columns,
            totalRows: output.rows.length,
            sample: output.rows.slice(0, 20) as JSONValue[],
            note: "O usuário já está vendo o gráfico/tabela. Comente os destaques em 1-3 frases.",
          },
        };
      }
      if (output.gaveUp) {
        return {
          type: "text",
          value:
            "Não tente mais SQL. Explique ao usuário que não foi possível responder e sugira reformular.",
        };
      }
      return {
        type: "text",
        value: `Erro do ClickHouse (tentativa ${output.attempt} de ${config.llm.maxSqlFailures}): ${output.error}\nCorrija o SQL. Se o erro for de coluna ou tabela, chame describe_schema.`,
      };
    },
  });
