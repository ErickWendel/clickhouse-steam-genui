// ELT: Node transporta (games.json -> steam.games_raw) e o ClickHouse transforma (002_transform.sql)
// uso: npm run ingest
import { createReadStream, existsSync } from "node:fs";
import { pipeline } from "node:stream/promises";
import streamObject from "stream-json/streamers/stream-object.js";
import { config } from "../config.ts";
import { createAdminClient } from "../lib/clickhouse/client.ts";
import { runSqlFile } from "./lib/run-sql-file.ts";
import { printTableStats } from "./lib/table-stats.ts";

const { jsonPath, batchSize } = config.dataset;
if (!existsSync(jsonPath)) {
  throw new Error(
    `${jsonPath} não encontrado. Baixe em https://www.kaggle.com/datasets/fronkongames/steam-games-dataset e extraia em data/`,
  );
}

const client = createAdminClient();
await client.command({ query: "TRUNCATE TABLE IF EXISTS steam.games_raw" });

type RawRow = { app_id: number; raw: string };
let count = 0;
const startedAt = performance.now();

const insertBatch = async (rows: RawRow[]) => {
  await client.insert({
    table: "steam.games_raw",
    values: rows,
    format: "JSONEachRow",
  });
  count += rows.length;
  const seconds = (performance.now() - startedAt) / 1000;
  process.stdout.write(
    `\r  🚚 ${count.toLocaleString("pt-BR")} jogos (${Math.round(count / seconds)}/s)`,
  );
};

// games.json é UM objeto gigante { "10": {...}, "20": {...} }
// streamObject emite { key, value } por jogo, sem carregar o arquivo inteiro na memória.
// Enviamos em lotes: cada INSERT é curto e a memória fica constante.
async function* toBatches(
  games: AsyncIterable<{ key: string; value: unknown }>,
) {
  let batch: RawRow[] = [];
  for await (const { key, value } of games) {
    batch.push({ app_id: Number(key), raw: JSON.stringify(value) });
    if (batch.length === batchSize) {
      await insertBatch(batch);
      batch = [];
    }
  }
  if (batch.length) await insertBatch(batch);
}

console.log(
  `📥 ${jsonPath} -> steam.games_raw (lotes de ${batchSize.toLocaleString("pt-BR")})`,
);
await pipeline(
  createReadStream(jsonPath),
  streamObject.withParserAsStream(),
  toBatches,
);
console.log(
  `\r  ✔ ${count.toLocaleString("pt-BR")} jogos em ${((performance.now() - startedAt) / 1000).toFixed(1)} s`,
);

console.log("🧪 db/002_transform.sql (limpeza em SQL)");
await runSqlFile(client, "db/002_transform.sql");

console.log("🔗 db/004_relations.sql (tabelas para JOIN)");
await runSqlFile(client, "db/004_relations.sql");

await printTableStats(client);
await client.close();
