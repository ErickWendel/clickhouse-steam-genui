import { tool, type JSONValue, type Tool } from "ai";
import { z } from "zod";
import { config } from "../../config.ts";

type SqlState = { failures: number };

// The model wrote the SQL, so it knows what each column means: it picks the chart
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
        "bar/horizontal-bar: ranking (horizontal for long names); line/area: evolution over time; pie: composition with up to 6 slices; scatter: two measures per item; table: everything else",
      ),
    x: z
      .string()
      .describe(
        "X axis / category column (e.g. name, year). In a scatter, the 1st measure",
      ),
    y: z
      .array(z.string())
      .min(1)
      .max(3)
      .describe(
        "Numeric column(s) to plot. In a scatter, the 2nd measure. Only combine columns on the same scale (a 0-1 score and revenue in millions on the same axis flatten the score): when in doubt, use one column and comment on the other in the text",
      ),
    series: z
      .string()
      .optional()
      .describe(
        "Optional: column that splits the series when the result is in long format (e.g. year, publisher, games -> series: publisher). Becomes one line/bar per value",
      ),
  })
  .describe(
    "How to visualize the result. Use the column names/aliases from your SELECT",
  );

export const runQueryInput = z.object({
  title: z.string().describe("Short result title, in the response language"),
  query: z
    .string()
    .describe("A single ClickHouse SQL SELECT, with readable aliases"),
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

// The MCP returns {columns, rows} as JSON text (in structuredContent.result and in content)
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

// ClickHouse errors include the service host and version: we strip them before
// showing them on screen and returning them to the model, which only needs the cause
export const cleanError = (message: string) =>
  message
    .replace(/\(for url [^)]*\)/g, "")
    .replace(/\(version [^)]*\)/g, "")
    .replace(/https?:\/\/[^\s)]+/g, "<clickhouse>")
    .trim()
    .slice(0, 600);

// Wraps the MCP run_query: counts failures per message and returns useful errors
// so the model can fix itself. After N failures, it tells the model to give up.
export const createRunQueryTool = (
  mcpRunQuery: Tool,
  state: SqlState = { failures: 0 },
) =>
  tool({
    description: `Runs a SELECT on ClickHouse (database "${config.clickhouse.database}") through the official MCP server. JOINs between games, game_tags, game_packages, companies and tag_pairs are allowed. Use it when no other tool answers the question. Call describe_schema first to see the columns and JOIN keys. Always pick how to visualize it in chart.`,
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
          error: "Attempt limit reached",
        };
      }
      try {
        // only the SQL goes to the MCP server; title and chart are for the UI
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
            note: "The user is already seeing the chart/table. Comment on the highlights in 1-3 sentences.",
          },
        };
      }
      if (output.gaveUp) {
        return {
          type: "text",
          value:
            "Do not try any more SQL. Explain to the user that it was not possible to answer and suggest rephrasing.",
        };
      }
      return {
        type: "text",
        value: `ClickHouse error (attempt ${output.attempt} of ${config.llm.maxSqlFailures}): ${output.error}\nFix the SQL. If the error is about a column or table, call describe_schema.`,
      };
    },
  });
