// Cria as tabelas e o usuário somente leitura no ClickHouse Cloud
// uso: npm run db:setup
import { createAdminClient } from "../lib/clickhouse/client.ts";
import { runSqlFile } from "./lib/run-sql-file.ts";

const agentPassword = process.env.CLICKHOUSE_AGENT_PASSWORD;
if (!agentPassword)
  throw new Error("CLICKHOUSE_AGENT_PASSWORD não definido no .env");

const client = createAdminClient();

console.log("📦 db/001_tables.sql");
await runSqlFile(client, "db/001_tables.sql");

console.log("🔒 db/003_readonly_user.sql");
await runSqlFile(client, "db/003_readonly_user.sql", {
  AGENT_PASSWORD: agentPassword,
});

await client.close();
console.log("✅ banco pronto. Próximo passo: npm run ingest");
