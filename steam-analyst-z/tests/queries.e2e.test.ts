import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { config } from "../config.ts";
import { getAgentClient } from "../lib/clickhouse/client.ts";
import { getGame, searchGames } from "../lib/queries/games.ts";
import { rankBy } from "../lib/queries/rank.ts";
import { compareScatter } from "../lib/queries/scatter.ts";
import { trendOverTime } from "../lib/queries/trend.ts";

describe("Queries no ClickHouse Cloud (e2e)", () => {
  after(() => getAgentClient().close());

  it("rankBy devolve o top N ordenado e com estatísticas do ClickHouse", async () => {
    const result = await rankBy({
      dimension: "genre",
      metric: "games",
      limit: 5,
    });

    assert.equal(result.rows.length, 5);
    assert.ok(
      result.rows[0].value >= result.rows[4].value,
      "deve vir do maior para o menor",
    );
    assert.equal(
      typeof result.rows[0].value,
      "number",
      "UInt64 deve chegar como número",
    );
    assert.ok(result.stats.readRows > 0, "deve reportar linhas lidas");
    assert.ok(result.stats.elapsedMs >= 0);
  });

  it('filtros de array ignoram maiúsculas e pontuação ("roguelike" encontra "Rogue-like")', async () => {
    const lower = await searchGames({
      filters: { tag: "roguelike" },
      limit: 3,
    });
    assert.ok(lower.rows.length > 0);
    assert.equal(
      lower.params.tag,
      "roguelike",
      "o valor vai como parâmetro, nunca concatenado no SQL",
    );
    assert.ok(!lower.sql.includes("'roguelike'"));
  });

  it("trendOverTime pivota uma coluna por série", async () => {
    const result = await trendOverTime({
      metric: "games",
      seriesBy: "genre",
      seriesLimit: 3,
      filters: { yearFrom: 2015, yearTo: 2020 },
    });

    assert.equal(result.series.length, 3);
    assert.deepEqual(
      result.rows.map((r) => r.year),
      [2015, 2016, 2017, 2018, 2019, 2020],
    );
    for (const series of result.series) assert.ok(series in result.rows[0]);
  });

  it("compareScatter amostra no banco e respeita o limite de pontos", async () => {
    const result = await compareScatter({ x: "price", y: "rating" });

    assert.ok(result.rows.length <= config.queries.scatterSampleSize);
    assert.ok(
      result.rows.every((row) => row.x > 0),
      "price exige jogos pagos",
    );
    assert.ok(
      result.rows.every((row) => row.y >= 0 && row.y <= 100),
      "rating em %",
    );
  });

  it("searchGames filtra por preço e getGame traz a ficha completa", async () => {
    const result = await searchGames({
      filters: { maxPrice: 10, category: "Online Co-op" },
      sortBy: "rating",
      limit: 6,
    });
    assert.ok(result.rows.length > 0);
    assert.ok(result.rows.every((game) => game.price <= 10));

    const detail = await getGame({ appId: result.rows[0].app_id });
    assert.equal(detail.rows[0].app_id, result.rows[0].app_id);
    assert.ok(Array.isArray(detail.rows[0].developers));
  });
});
