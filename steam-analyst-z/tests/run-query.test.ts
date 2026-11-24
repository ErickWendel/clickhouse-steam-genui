import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Tool } from "ai";
import {
  cleanError,
  createRunQueryTool,
  runQueryInput,
  type RunQueryOutput,
} from "../lib/tools/run-query.ts";

// MCP falso: devolve o mesmo formato do mcp-clickhouse ({columns, rows} como texto JSON)
const fakeMcp = (
  respond: (query: string) => { isError?: boolean; text: string },
) => {
  const calls: unknown[] = [];
  const tool = {
    execute: async (input: { query: string }) => {
      calls.push(input);
      const { isError, text } = respond(input.query);
      return {
        isError,
        content: [{ type: "text", text }],
        structuredContent: { result: text },
      };
    },
  } as unknown as Tool;
  return { tool, calls };
};

const options = { toolCallId: "t", messages: [] };
const chart = { type: "horizontal-bar" as const, x: "name", y: ["revenue"] };
const run = (tool: ReturnType<typeof createRunQueryTool>, query: string) =>
  tool.execute!(
    { title: "Receita", query, chart },
    options as never,
  ) as Promise<RunQueryOutput>;

describe("run_query: SQL via MCP com gráfico escolhido pelo modelo (sem LLM)", () => {
  it("exige title e chart com tipo válido", () => {
    assert.equal(runQueryInput.safeParse({ query: "SELECT 1" }).success, false);
    assert.equal(
      runQueryInput.safeParse({
        title: "t",
        query: "SELECT 1",
        chart: { type: "donut", x: "a", y: ["b"] },
      }).success,
      false,
    );
    assert.equal(
      runQueryInput.safeParse({ title: "t", query: "SELECT 1", chart }).success,
      true,
    );
  });

  it("manda só o SQL para o MCP e devolve linhas + title + chart para a UI", async () => {
    const mcp = fakeMcp(() => ({
      text: JSON.stringify({
        columns: ["name", "revenue"],
        rows: [["Palworld", 1.6e9]],
      }),
    }));
    const output = await run(
      createRunQueryTool(mcp.tool),
      "SELECT name, revenue FROM games",
    );

    assert.deepEqual(mcp.calls, [{ query: "SELECT name, revenue FROM games" }]);
    assert.equal(output.ok, true);
    assert.equal(output.title, "Receita");
    assert.deepEqual(output.chart, chart);
    assert.deepEqual(output.ok && output.rows, [["Palworld", 1.6e9]]);
  });

  it("conta falhas e manda o modelo desistir depois do limite", async () => {
    const mcp = fakeMcp(() => ({
      isError: true,
      text: "Code: 47. Unknown identifier ownres",
    }));
    const tool = createRunQueryTool(mcp.tool, { failures: 0 });

    for (const attempt of [1, 2, 3]) {
      const output = await run(tool, "SELECT ownres FROM games");
      assert.equal(output.ok, false);
      assert.equal(output.attempt, attempt);
      assert.match(!output.ok ? output.error : "", /ownres/);
    }
    const gaveUp = await run(tool, "SELECT 1");
    assert.equal(!gaveUp.ok && gaveUp.gaveUp, true);
    assert.equal(mcp.calls.length, 3, "a 4ª tentativa nem chega ao banco");
  });

  it("tira host e versão do erro antes de mostrar na tela e mandar ao modelo", () => {
    const raw =
      "Code: 47. DB::Exception: Unknown identifier `publisher`. Maybe you meant: ['publishers']. (UNKNOWN_IDENTIFIER) (version 26.6.1.2455 (official build)) (for url https://abc123.eastus2.azure.clickhouse.cloud:8443)";
    const cleaned = cleanError(raw);
    assert.match(cleaned, /Maybe you meant: \['publishers'\]/);
    assert.doesNotMatch(cleaned, /clickhouse\.cloud|abc123|version 26/);
  });
});
