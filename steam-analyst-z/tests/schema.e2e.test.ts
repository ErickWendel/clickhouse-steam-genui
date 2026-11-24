import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { getAgentClient } from "../lib/clickhouse/client.ts";
import { describeSchema as describeSchemaFn } from "../lib/queries/schema.ts";
import { describeSchemaTool } from "../lib/tools/describe-schema.ts";

type Rows = Record<string, unknown>[];

// As tabelas para JOIN e o que o agente enxerga delas (sem LLM)
describe("Schema relacional e JOINs do agente (e2e)", () => {
  const agent = getAgentClient();
  after(() => agent.close());

  const query = async (sql: string) =>
    (await agent
      .query({
        query: sql,
        format: "JSONEachRow",
        clickhouse_settings: { output_format_json_quote_64bit_integers: 0 },
      })
      .then((r) => r.json())) as Rows;

  // a tool é chamada direto, sem LLM (igual em tools.e2e.test.ts)
  const describeSchema = async () => {
    const tool = describeSchemaTool as {
      execute?: Function;
      toModelOutput?: Function;
    };
    const options = { toolCallId: "t", messages: [] };
    const output = (await tool.execute!({}, options)) as Awaited<
      ReturnType<typeof describeSchemaFn>
    >;
    const text = (await tool.toModelOutput!({
      toolCallId: "t",
      input: {},
      output,
    })) as { type: string; value: string };
    return { output, text };
  };

  it("describe_schema lista as tabelas com os COMMENTs e esconde as internas", async () => {
    const { output } = await describeSchema();
    const names = output.tables.map((t) => t.name);
    for (const table of [
      "games",
      "game_tags",
      "game_packages",
      "companies",
      "tag_pairs",
    ]) {
      assert.ok(names.includes(table), `faltou ${table}`);
    }
    assert.ok(!names.includes("games_raw"), "games_raw é interna do ELT");
    assert.ok(!names.includes("tag_pairs_mv"), "a MV é interna");

    const votes = output.tables
      .find((t) => t.name === "game_tags")!
      .columns.find((c) => c.name === "votes");
    assert.match(
      votes?.comment ?? "",
      /votos/,
      "o COMMENT do .sql chega ao modelo",
    );
  });

  it("o modelo recebe as chaves de JOIN e as regras em texto compacto", async () => {
    const { text } = await describeSchema();
    assert.equal(text.type, "text");
    const { value } = text;
    assert.match(value, /JOIN steam\.games g USING app_id/);
    assert.match(value, /dictGet/);
    assert.ok(
      value.length < 12_000,
      `schema grande demais para o modelo: ${value.length}`,
    );
  });

  it("game_tags guarda os votos na ordem do JSON (Terraria)", async () => {
    const [top] = await query(
      "SELECT tag, votes, rank FROM steam.game_tags WHERE app_id = 105600 ORDER BY rank LIMIT 1",
    );
    assert.equal(top.rank, 1);
    assert.ok((top.votes as number) > 1000);
  });

  it("tag_pairs tem as duas direções do par", async () => {
    const rows = await query(`
      SELECT tag_a, tag_b, sum(games) AS games FROM steam.tag_pairs
      WHERE (tag_a, tag_b) IN [('Rogue-like', 'Indie'), ('Indie', 'Rogue-like')]
      GROUP BY tag_a, tag_b`);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].games, rows[1].games);
  });

  it("o agente faz JOIN entre game_tags e games", async () => {
    const rows = await query(`
      SELECT t.tag, count() AS jogos FROM steam.game_tags t
      JOIN steam.games g USING app_id
      WHERE t.rank = 1 AND g.total_reviews >= 1000
      GROUP BY t.tag ORDER BY jogos DESC LIMIT 3`);
    assert.equal(rows.length, 3);
  });

  it("o agente usa o dicionário de empresas (dictGet)", async () => {
    const [row] = await query(
      "SELECT dictGet('steam.companies_dict', 'first_year', 'Valve') AS first_year",
    );
    assert.ok(
      (row.first_year as number) <= 2000,
      "Valve lançou o 1º jogo nos anos 90",
    );
  });

  it("companies conta uma vez o jogo em que a empresa é dev e publisher", async () => {
    const [row] = await query(
      "SELECT developed, published, self_published FROM steam.companies WHERE name = 'Re-Logic'",
    );
    assert.ok((row.self_published as number) >= 1, "Terraria é autopublicado");
  });
});
