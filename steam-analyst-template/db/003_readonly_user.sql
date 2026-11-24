-- Usuário do app e do MCP. Quem protege o banco é o ClickHouse, não o prompt.
-- {{AGENT_PASSWORD}} é substituído pelo scripts/db-setup.ts a partir do .env

CREATE SETTINGS PROFILE OR REPLACE steam_agent_profile SETTINGS
    -- valores MAX: o cliente pode pedir menos, nunca mais
    -- 2 = não pode escrever nem alterar schema, mas pode ajustar settings da sessão
    readonly = 2,
    max_execution_time = 5 MAX 5,
    max_result_rows = 10000 MAX 10000,
    result_overflow_mode = 'throw' CONST,
    max_memory_usage = 2000000000 MAX 2000000000,
    -- JOIN guarda a tabela da direita em memória: limite próprio para um JOIN ruim não estourar
    max_bytes_in_join = 500000000 MAX 500000000,
    -- se o usuário clicar em cancelar e a conexão cair, o ClickHouse mata a query
    cancel_http_readonly_queries_on_client_close = 1 CONST;

CREATE USER OR REPLACE steam_agent
    IDENTIFIED WITH sha256_password BY '{{AGENT_PASSWORD}}'
    DEFAULT DATABASE steam
    SETTINGS PROFILE steam_agent_profile;

GRANT SELECT ON steam.* TO steam_agent;
-- dictGet é um privilégio separado do SELECT
GRANT dictGet ON steam.* TO steam_agent;

CREATE QUOTA OR REPLACE steam_agent_quota
    FOR INTERVAL 1 hour MAX queries = 2000, read_rows = 5000000000
    TO steam_agent;
