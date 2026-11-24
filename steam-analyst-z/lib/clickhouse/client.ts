import { createClient, type ClickHouseClient } from "@clickhouse/client";
import { config } from "../../config.ts";

const required = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} não definido no .env`);
  return value;
};

let agentClient: ClickHouseClient | undefined;

// Usuário somente leitura: usado pelo app (tools e drilldown)
export const getAgentClient = () => {
  agentClient ??= createClient({
    url: required("CLICKHOUSE_URL"),
    username: config.clickhouse.agentUser,
    password: required("CLICKHOUSE_AGENT_PASSWORD"),
    database: config.clickhouse.database,
    request_timeout: config.clickhouse.requestTimeoutMs,
    application: "steam-analyst",
  });
  return agentClient;
};

// Usuário admin: usado só pelos scripts (db:setup e ingest)
export const createAdminClient = () =>
  createClient({
    url: required("CLICKHOUSE_URL"),
    username: required("CLICKHOUSE_ADMIN_USER"),
    password: required("CLICKHOUSE_ADMIN_PASSWORD"),
    request_timeout: 600_000,
    application: "steam-analyst-scripts",
    // mantém a conexão viva em queries longas (o load balancer do Cloud corta conexões ociosas)
    clickhouse_settings: {
      send_progress_in_http_headers: 1,
      http_headers_progress_interval_ms: "10000",
    },
  });
