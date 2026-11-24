# 🎮 Steam Analyst (template)

Ponto de partida do vídeo. A infraestrutura já está pronta: ELT no ClickHouse Cloud (com tabelas relacionadas para JOIN), queries, componentes de gráfico, chat (assistant-ui), i18n, MCP com `run_query` e `describe_schema`, e testes.

Você vai implementar o **núcleo de generative UI**: as tools que o agente chama, a ligação de cada tool com o seu componente e o clique nos gráficos.

A versão completa está em [`../steam-analyst-z`](../steam-analyst-z).

## Preparação

Pré-requisitos: Node 26 (`nvm use`), [uv](https://docs.astral.sh/uv/), um serviço no [ClickHouse Cloud](https://clickhouse.cloud) e uma chave do [OpenRouter](https://openrouter.ai/keys).

```bash
npm install
cp .env.example .env   # preencha os segredos
```

1. **Dataset.** Baixe o zip em [kaggle.com/datasets/fronkongames/steam-games-dataset](https://www.kaggle.com/datasets/fronkongames/steam-games-dataset) e extraia o `games.json` em `data/`.
2. **Banco.** `npm run db:setup`
3. **Ingestão.** `npm run ingest` (streaming do JSON + ELT em SQL)
4. **Testes em modo watch.** `npm run test:dev`
5. **App.** `npm run dev` e abra http://localhost:3000

No começo, `queries`, `guardrails`, `schema` e `run_query` já passam. Os testes de `tools`, `next-steps` e `drilldown` começam **vermelhos**: cada passo abaixo deixa uma parte verde.

## O que implementar (`// TODO`)

| Passo | Arquivo | O que fazer | Testes que ficam verdes |
|---|---|---|---|
| 1 | `lib/tools/rank-by.ts` | schema zod (enums fechados + regra da pizza), `execute` e `toModelOutput` | `tools` › rank_by |
| 2 | `lib/tools/trend-over-time.ts` | idem, com `seriesBy` e a regra do `stacked-area` | `tools` › trend_over_time |
| 3 | `lib/tools/compare-scatter.ts` | idem; o modelo recebe só médias, nenhum ponto | `tools` › compare_scatter |
| 4 | `lib/tools/search-games.ts` | idem; o modelo recebe só 5 jogos | `tools` › search_games |
| 5 | `lib/tools/show-game.ts` | um jogo só, por nome ou pelo 1º colocado de um critério | `tools` › show_game |
| 6 | `lib/tools/suggest-next-steps.ts` | botões de próximos passos + pergunta de sim/não | `next-steps` |
| 7 | `components/tools/toolkit.tsx` | registrar cada tool com o seu componente (o nome é a ligação) | ver no navegador |
| 8 | `app/api/drilldown/route.ts` | clique no gráfico → ClickHouse direto, sem LLM | `drilldown` |

Os contratos de saída de cada tool (o que o componente recebe) estão em `lib/tools/outputs.ts`.

### Conceitos de cada passo

- **Schema zod = o que o modelo pode pedir.** Enums fechados (métricas, dimensões, variantes) impedem SQL inventado; mensagens de erro claras fazem o modelo se corrigir sozinho.
- **`execute` = a UI recebe todas as linhas.** Ele chama as funções prontas de `lib/queries` e repassa o `abortSignal`, para o botão de parar cancelar a query no ClickHouse.
- **`toModelOutput` = o modelo recebe só um resumo.** Menos tokens, mais rápido e menos números inventados.
- **Toolkit = generative UI.** O nome da tool no servidor liga o resultado ao componente React.
- **Drill-down sem LLM.** O clique reaproveita as mesmas queries, e o rodapé mostra os milissegundos reais do ClickHouse.

Antes de registrar o toolkit (passo 7), o chat mostra o JSON cru de cada tool. É um bom "antes e depois" para o vídeo.
