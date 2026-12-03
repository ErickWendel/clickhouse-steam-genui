import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { POST } from "../app/api/drilldown/route.ts";
import { getAgentClient } from "../lib/clickhouse/client.ts";

// O handler do Next é só uma função Request -> Response: dá para testar sem subir o servidor
const drilldown = (body: unknown) =>
  POST(
    new Request("http://localhost/api/drilldown", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "sec-fetch-site": "same-origin",
      },
      body: JSON.stringify(body),
    }),
  );

describe("/api/drilldown: clique no gráfico sem LLM (e2e)", () => {
  after(() => getAgentClient().close());

  it("clique em uma barra de gênero devolve os jogos daquele gênero", async () => {
    const response = await drilldown({
      kind: "games",
      filters: { genre: "RPG" },
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.kind, "games");
    assert.ok(body.rows.length > 0);
    assert.ok(
      body.rows.every((game: { genres: string[] }) =>
        game.genres.includes("RPG"),
      ),
    );
    assert.ok(body.stats.elapsedMs >= 0, "traz as estatísticas para o rodapé");
  });

  it("clique em um ano devolve só jogos daquele ano", async () => {
    const body = await (
      await drilldown({
        kind: "games",
        filters: { yearFrom: 2020, yearTo: 2020 },
      })
    ).json();
    assert.ok(
      body.rows.every(
        (game: { release_year: number }) => game.release_year === 2020,
      ),
    );
  });

  it("clique em um ponto/card devolve a ficha do jogo", async () => {
    const list = await (await drilldown({ kind: "games", filters: {} })).json();
    const appId = list.rows[0].app_id;

    const body = await (await drilldown({ kind: "game", appId })).json();
    assert.equal(body.kind, "game");
    assert.equal(body.rows[0].app_id, appId);
    assert.equal(typeof body.rows[0].short_description, "string");
  });

  it("rejeita pedidos inválidos e requisições de outra origem", async () => {
    assert.equal((await drilldown({ kind: "drop-table" })).status, 400);

    const crossOrigin = await POST(
      new Request("http://localhost/api/drilldown", {
        method: "POST",
        headers: { "sec-fetch-site": "cross-site" },
        body: JSON.stringify({ kind: "game", appId: 10 }),
      }),
    );
    assert.equal(crossOrigin.status, 403);
  });
});
