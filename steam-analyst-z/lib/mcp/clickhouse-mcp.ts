// MCP oficial do ClickHouse via stdio: o próprio app inicia o processo (uvx),
// igual aos exemplos da pós com npx. Nada de serviço extra para subir.
// https://github.com/ClickHouse/mcp-clickhouse
import { createMCPClient, type MCPClient } from "@ai-sdk/mcp";
import { StdioMCPTransport } from "@ai-sdk/mcp/mcp-stdio";
import { config } from "../../config.ts";

let clientPromise: Promise<MCPClient> | undefined;

const mcpEnv = () => {
  const url = new URL(process.env.CLICKHOUSE_URL ?? "");
  return {
    // só o necessário: o processo filho não recebe os outros segredos do .env
    PATH: process.env.PATH ?? "",
    HOME: process.env.HOME ?? "",
    CLICKHOUSE_HOST: url.hostname,
    CLICKHOUSE_PORT: url.port || "8443",
    CLICKHOUSE_SECURE: String(url.protocol === "https:"),
    CLICKHOUSE_USER: config.clickhouse.agentUser,
    CLICKHOUSE_PASSWORD: process.env.CLICKHOUSE_AGENT_PASSWORD ?? "",
    CLICKHOUSE_DATABASE: config.clickhouse.database,
  };
};

// Um único processo MCP reaproveitado entre as requisições
const getClient = () => {
  clientPromise ??= createMCPClient({
    transport: new StdioMCPTransport({
      command: config.mcp.command,
      args: config.mcp.args,
      env: mcpEnv(),
    }),
    // handshake clássico (initialize): na 1ª execução o uvx ainda está baixando o pacote
    // e a sondagem de protocolo do AI SDK estoura o tempo
    protocolVersionDiscovery: false,
  }).catch((error) => {
    clientPromise = undefined; // tenta de novo na próxima mensagem
    throw error;
  });
  return clientPromise;
};

export const getClickHouseMcpTools = async () => {
  const tools = await (await getClient()).tools();
  // do MCP usamos só o run_query; o schema vem da nossa describe_schema (com as chaves de JOIN)
  const { run_query } = tools;
  if (!run_query) {
    throw new Error(
      `MCP do ClickHouse não expôs run_query (recebido: ${Object.keys(tools).join(", ")})`,
    );
  }
  return { runQuery: run_query };
};
