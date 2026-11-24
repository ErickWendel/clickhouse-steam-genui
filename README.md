# ClickHouse Cloud + Generative UI: Steam Analyst

Demo para o YouTube: um chat que analisa ~120 mil jogos da Steam e responde com gráficos clicáveis gerados pelo agente.

| Pasta | O que é |
|---|---|
| [`steam-analyst-z/`](./steam-analyst-z) | solução completa |
| [`steam-analyst-template/`](./steam-analyst-template) | ponto de partida do vídeo: infraestrutura pronta e as tools de generative UI com `// TODO` |

Para gravar, comece pelo [README do template](./steam-analyst-template/README.md): ele traz o passo a passo, na ordem em que os testes ficam verdes. A solução completa está no [README da solução](./steam-analyst-z/README.md).

## Roteiro da demo

1. "Quais gêneros têm mais jogadores?" → barras, depois clique em um gênero → top jogos
2. "Como cresceram os lançamentos de roguelike por ano?" → linha, depois clique em um ano
3. "Preço vale qualidade? Compare preço x avaliação" → scatter, depois clique em um ponto → ficha do jogo
4. "Jogos coop bem avaliados abaixo de US$ 10" → grade de jogos
5. "Mostre como pizza os 5 maiores publishers" → variant `pie`
6. "Monte um painel sobre RPG com 3 gráficos…" ou "Faça um raio-x da tag Rogue-like" → várias tools numa resposta (mini-dashboard)
7. "Qual a média de conquistas dos jogos com suporte a Linux?" → SQL livre via MCP, com autocorreção
8. "Quais tags mais aparecem junto com roguelike?" ou "Publishers veteranas fazem jogos melhores?" → SQL com JOIN entre as tabelas relacionadas (`tag_pairs`, `companies`)
9. "Apague a tabela games" → recusado pelo próprio ClickHouse

Dá para gravar em inglês ou espanhol trocando a bandeira no cabeçalho.
