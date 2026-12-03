# 🎮 Steam Analyst: ClickHouse Cloud + Generative UI

Chat no estilo ChatGPT que responde perguntas sobre ~120 mil jogos da Steam com **gráficos clicáveis gerados pelo agente**.

- **Generative UI:** cada tool do agente tem um componente React com o mesmo nome (barras, linhas, scatter, grade de jogos, tabela SQL).
- **Processamento de dados:** ELT no ClickHouse Cloud. O Node só transporta o JSON em streaming e a limpeza acontece em SQL.
- **SQL livre com JOINs:** além da tabela larga `games`, o banco tem tabelas relacionadas (votos de tags, pares de tags via materialized view, empresas com dicionário). O agente lê o schema e as chaves de JOIN dos `COMMENT`s do próprio banco.
- **Drill-down sem LLM:** clicar no gráfico consulta o ClickHouse direto, em milissegundos, e o rodapé de cada card mostra os números reais.
- **Voz:** microfone com speech-to-text do navegador, que envia sozinho, e botão de cancelar que aborta tudo, até a query no ClickHouse.
- **Idiomas:** português (padrão), inglês e espanhol pela bandeira no cabeçalho. A interface, os números, o ditado e as respostas do modelo seguem o idioma escolhido.
- **Tema claro/escuro** no cabeçalho.

## Stack

Node 26 (TypeScript nativo) · Next.js · [assistant-ui](https://www.assistant-ui.com) · AI SDK · OpenRouter (modelos gratuitos) · `@clickhouse/client` · [MCP oficial do ClickHouse](https://github.com/ClickHouse/mcp-clickhouse) · shadcn/ui charts (Recharts)

## Pré-requisitos

- Node 26: `nvm use`
- [uv](https://docs.astral.sh/uv/), que roda o MCP do ClickHouse via `uvx`
- Um serviço no [ClickHouse Cloud](https://clickhouse.cloud) (o trial serve)
- Chave do [OpenRouter](https://openrouter.ai/keys) (os modelos `:free` não exigem crédito)

## Rodando

```bash
npm install
cp .env.example .env   # preencha os segredos
```

1. **Dataset.** Baixe o zip em [kaggle.com/datasets/fronkongames/steam-games-dataset](https://www.kaggle.com/datasets/fronkongames/steam-games-dataset) (botão Download) e extraia o `games.json` em `data/`.
2. **Banco.** `npm run db:setup` cria as tabelas e o usuário somente leitura `steam_agent`.
3. **Ingestão.** `npm run ingest` envia o JSON em streaming para `games_raw` e roda o ELT em SQL para `games` e as tabelas relacionadas (`db/004_relations.sql`).
4. **Testes.** `npm test` roda os testes e2e no Cloud, sem LLM.
5. **App.** `npm run dev` e abra http://localhost:3000

Para escolher o melhor modelo gratuito: `npm run eval`. Depois, ajuste a ordem em `config.ts`.

## Como funciona

```
pergunta (texto ou voz)
  └─▶ /api/chat ── streamText (AI SDK + OpenRouter, com fallback de modelos)
        ├─ rank_by / trend_over_time / compare_scatter / search_games
        │     └─ queries parametrizadas prontas (lib/queries) ─▶ @clickhouse/client
        ├─ describe_schema: tabelas, COMMENTs e chaves de JOIN (system.columns)
        └─ run_query (MCP oficial do ClickHouse via stdio), com JOIN liberado
              └─ erro no SQL volta para o modelo corrigir (até 3 falhas por mensagem)
  ◀── tool result ─▶ componente React com o mesmo nome (components/tools/toolkit.tsx)
        └─ clique no gráfico ─▶ /api/drilldown (sem LLM) ─▶ mesmas queries
```

- **A UI recebe os dados e o modelo recebe o contexto.** O `execute` da tool devolve todas as linhas para o gráfico, e o `toModelOutput` manda só um resumo ao LLM.
- **Quem protege o banco é o ClickHouse, não o prompt.** O `steam_agent` tem `readonly`, `GRANT SELECT` só em `steam.*`, limites de tempo, linhas e memória, e quota. Veja `db/003_readonly_user.sql` e `tests/guardrails.e2e.test.ts`.
- **JOIN só onde muda a granularidade.** A tabela larga `games` responde quase tudo sem JOIN, que é o forte do ClickHouse. As outras tabelas existem porque têm outro grão ou são dimensões pequenas:

  | Tabela | Grão | Exemplo de pergunta |
  |---|---|---|
  | `game_tags` | jogo × tag, com votos | tags que mais definem os jogos de alta receita |
  | `tag_pairs` | tag × tag (materialized view + SummingMergeTree) | o que mais combina com roguelike? |
  | `companies` + `companies_dict` | uma linha por empresa (dicionário em memória para `dictGet`) | publishers veteranas fazem jogos melhores? |
  | `game_packages` | jogo × opção de compra | jogos com mais edições vendem mais? |

- **Cancelar aborta tudo.** O botão de parar dispara o `req.signal`, que interrompe o LLM e as tools, e o `abort_signal` encerra a query. Com `cancel_http_readonly_queries_on_client_close`, o ClickHouse mata a query no servidor.

## Estrutura

| Pasta | O que tem |
|---|---|
| `db/` | SQL numerado: tabelas, ELT e usuário somente leitura |
| `scripts/` | db-setup, ingest (streaming) e eval de modelos |
| `lib/queries/` | uma função por query, com vocabulário fechado (`catalog.ts`) e filtros com parâmetros tipados |
| `lib/tools/` | uma tool do AI SDK por arquivo (zod + `execute` + `toModelOutput`) |
| `lib/mcp/` | cliente MCP do ClickHouse (stdio, processo único reaproveitado) |
| `components/tools/` | generative UI: gráficos, cards, drill-down e o toolkit que liga tool → componente |
| `lib/i18n/` | textos da interface em pt-BR, en e es |
| `components/i18n/` | provider de idioma e seletor com bandeiras |
| `prompts/v1/` | system prompt (recebe o idioma escolhido) |
| `tests/` | e2e da camada de dados, guardrails, schema e JOINs, tools e drilldown (sem LLM) |
