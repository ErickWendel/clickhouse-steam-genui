import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { after, describe, it } from "node:test";
import { createAdminClient, getAgentClient } from "../lib/clickhouse/client.ts";

// "Quem protege o banco é o ClickHouse, não o prompt"
describe("Guardrails do usuário steam_agent (e2e)", () => {
  const agent = getAgentClient();
  const admin = createAdminClient();
  after(async () => {
    await agent.close();
    await admin.close();
  });

  const rejects = (query: string) =>
    assert.rejects(
      agent.command({ query }),
      /readonly|Not enough privileges|ACCESS_DENIED/i,
    );

  it("recusa DROP, INSERT, ALTER e CREATE", async () => {
    await rejects("DROP TABLE steam.games");
    await rejects("INSERT INTO steam.games (app_id, name) VALUES (1, 'hack')");
    await rejects("ALTER TABLE steam.games DELETE WHERE 1");
    await rejects("CREATE TABLE steam.hack (id UInt8) ENGINE = Memory");
  });

  it("não consegue afrouxar os próprios limites", async () => {
    await assert.rejects(
      agent.query({
        query: "SELECT 1",
        clickhouse_settings: { max_execution_time: 600 },
      }),
      /max_execution_time|should not be greater|SETTING_CONSTRAINT_VIOLATION/i,
    );
  });

  it("mata queries pesadas pelo limite de tempo", async () => {
    await assert.rejects(
      agent
        .query({
          query:
            "SELECT count() FROM numbers(1e13) WHERE sipHash64(number) = 0",
        })
        .then((r) => r.text()),
      /TIMEOUT_EXCEEDED|Timeout exceeded|estimated query execution time/i,
    );
  });

  it("cancelar no cliente encerra a query no servidor", async () => {
    const queryId = `cancel-test-${Date.now()}`;
    const controller = new AbortController();
    const running = agent
      .query({
        query: "SELECT count() FROM numbers(1e12) WHERE sipHash64(number) = 0",
        query_id: queryId,
        abort_signal: controller.signal,
      })
      .then((r) => r.text());

    await sleep(500);
    controller.abort();
    await assert.rejects(running);

    // dá um tempo para o servidor perceber a conexão fechada
    await sleep(1500);
    const result = await admin.query({
      query:
        "SELECT count() AS running FROM clusterAllReplicas(default, system.processes) WHERE query_id = {id:String}",
      query_params: { id: queryId },
      format: "JSONEachRow",
    });
    const [{ running: stillRunning }] = await result.json<{
      running: string;
    }>();
    assert.equal(
      Number(stillRunning),
      0,
      "a query não deve continuar rodando no ClickHouse",
    );
  });
});
