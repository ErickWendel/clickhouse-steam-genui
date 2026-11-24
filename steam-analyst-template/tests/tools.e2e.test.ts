import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { getAgentClient } from "../lib/clickhouse/client.ts";
import {
  compareScatterInput,
  compareScatterTool,
} from "../lib/tools/compare-scatter.ts";
import { rankByInput, rankByTool } from "../lib/tools/rank-by.ts";
import { searchGamesTool } from "../lib/tools/search-games.ts";
import { showGameInput, showGameTool } from "../lib/tools/show-game.ts";
import {
  trendOverTimeInput,
  trendOverTimeTool,
} from "../lib/tools/trend-over-time.ts";

// As tools são testadas direto, sem LLM: determinístico e rápido
type AnyTool = { execute?: Function; toModelOutput?: Function };
const options = { toolCallId: "test", messages: [], abortSignal: undefined };

const run = async <O>(tool: AnyTool, input: unknown) =>
  (await tool.execute!(input, options)) as O;

const modelOutput = (tool: AnyTool, input: unknown, output: unknown) =>
  tool.toModelOutput!({ toolCallId: "test", input, output }) as {
    type: string;
    value: Record<string, unknown>;
  };

describe("Tools de generative UI (sem LLM)", () => {
  after(() => getAgentClient().close());

  describe("validação com zod", () => {
    it("rejeita métrica que não existe", () => {
      const parsed = rankByInput.safeParse({
        title: "x",
        dimension: "genre",
        metric: "lucro",
      });
      assert.equal(parsed.success, false);
    });

    it("rejeita pizza com fatias demais", () => {
      const parsed = rankByInput.safeParse({
        title: "x",
        dimension: "genre",
        metric: "games",
        variant: "pie",
        limit: 20,
      });
      assert.equal(parsed.success, false);
      assert.match(parsed.error!.issues[0].message, /pizza/i);
    });

    it("rejeita stacked-area sem seriesBy e scatter com eixos iguais", () => {
      assert.equal(
        trendOverTimeInput.safeParse({
          title: "x",
          metric: "games",
          variant: "stacked-area",
        }).success,
        false,
      );
      assert.equal(
        compareScatterInput.safeParse({ title: "x", x: "price", y: "price" })
          .success,
        false,
      );
    });

    it("aplica defaults (variant, limit)", () => {
      const parsed = rankByInput.parse({
        title: "x",
        dimension: "tag",
        metric: "owners",
      });
      assert.equal(parsed.variant, "bar");
      assert.equal(parsed.limit, 10);
    });
  });

  describe("execute: a UI recebe todas as linhas", () => {
    it("rank_by", async () => {
      const input = rankByInput.parse({
        title: "Gêneros",
        dimension: "genre",
        metric: "games",
        limit: 8,
      });
      const output = await run<{
        rows: unknown[];
        variant: string;
        metricLabel: string;
        sql: string;
      }>(rankByTool, input);

      assert.equal(output.rows.length, 8);
      assert.equal(output.variant, "bar");
      assert.equal(output.metricLabel, "Jogos");
      assert.ok(output.sql.includes("arrayJoin(genres)"));
    });

    it("trend_over_time e compare_scatter", async () => {
      const trend = await run<{ rows: unknown[]; series: string[] }>(
        trendOverTimeTool,
        trendOverTimeInput.parse({
          title: "t",
          metric: "games",
          filters: { yearFrom: 2018, yearTo: 2020 },
        }),
      );
      assert.deepEqual(trend.series, ["total"]);
      assert.equal(trend.rows.length, 3);

      const scatter = await run<{ rows: unknown[]; xLabel: string }>(
        compareScatterTool,
        compareScatterInput.parse({ title: "s", x: "price", y: "rating" }),
      );
      assert.ok(scatter.rows.length > 100);
      assert.equal(scatter.xLabel, "Preço (US$)");
    });
  });

  describe("toModelOutput: o modelo recebe só um resumo", () => {
    it("rank_by manda amostra pequena, sem as linhas completas", async () => {
      const input = rankByInput.parse({
        title: "Jogos",
        dimension: "game",
        metric: "reviews",
        limit: 25,
      });
      const output = await run<{ rows: unknown[] }>(rankByTool, input);
      const summary = modelOutput(rankByTool, input, output);

      assert.equal(output.rows.length, 25);
      assert.equal(summary.type, "json");
      assert.equal(summary.value.totalRows, 25);
      assert.equal((summary.value.sample as unknown[]).length, 5);
      assert.ok(
        !("rows" in summary.value),
        "linhas completas não vão para o modelo",
      );
    });

    it("compare_scatter não manda nenhum ponto, só médias", async () => {
      const input = compareScatterInput.parse({
        title: "s",
        x: "price",
        y: "rating",
      });
      const output = await run<{ rows: unknown[] }>(compareScatterTool, input);
      const summary = modelOutput(compareScatterTool, input, output);

      assert.equal((summary.value.sample as unknown[]).length, 0);
      assert.equal(typeof summary.value.avgX, "number");
      assert.ok(
        JSON.stringify(summary).length < 1000,
        "resumo deve ser pequeno",
      );
    });

    it("search_games manda só 5 jogos com campos essenciais", async () => {
      const input = { title: "busca", sortBy: "reviews" as const, limit: 12 };
      const output = await run<{ rows: unknown[] }>(searchGamesTool, input);
      const summary = modelOutput(searchGamesTool, input, output);

      assert.equal(output.rows.length, 12);
      assert.equal((summary.value.games as unknown[]).length, 5);
      assert.deepEqual(
        Object.keys((summary.value.games as object[])[0]).sort(),
        ["name", "price", "rating", "release_year"],
      );
    });
  });

  describe("show_game: pergunta sobre UM jogo mostra só a ficha", () => {
    it("exige name ou sortBy", () => {
      assert.equal(showGameInput.safeParse({ title: "x" }).success, false);
      assert.equal(
        showGameInput.safeParse({ title: "x", name: "Terraria" }).success,
        true,
      );
    });

    it("pelo nome (sem diferenciar maiúsculas), preferindo o match exato", async () => {
      const output = await run<{ game: { name: string; est_revenue: number } }>(
        showGameTool,
        { title: "t", name: "terraria" },
      );
      assert.equal(output.game.name, "Terraria");
      assert.ok(output.game.est_revenue > 0, "jogo pago tem receita estimada");
    });

    it("sem nome: o 1º colocado do critério (maior receita estimada)", async () => {
      const output = await run<{ game: { name: string; est_revenue: number } }>(
        showGameTool,
        { title: "t", sortBy: "revenue" },
      );
      const top = await run<{ rows: { value: number }[] }>(
        rankByTool,
        rankByInput.parse({
          title: "t",
          dimension: "game",
          metric: "revenue",
          limit: 2,
        }),
      );
      assert.ok(
        output.game.est_revenue > 1e9,
        "o líder estimado passa de US$ 1 bi",
      );
      assert.ok(top.rows[0].value >= top.rows[1].value);
    });

    it("receita estimada não empata como as faixas de donos do SteamSpy", async () => {
      const top = await run<{ rows: { value: number }[] }>(
        rankByTool,
        rankByInput.parse({
          title: "t",
          dimension: "game",
          metric: "revenue",
          limit: 10,
        }),
      );
      assert.equal(new Set(top.rows.map((row) => row.value)).size, 10);
    });
  });
});
