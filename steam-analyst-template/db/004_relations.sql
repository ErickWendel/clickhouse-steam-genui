-- Tabelas relacionadas a steam.games, para o agente fazer JOIN quando a pergunta pedir.
-- Regra do ClickHouse: só vale separar o que tem OUTRA granularidade (jogo × tag, jogo × pacote)
-- ou é uma dimensão pequena (companies). O resto continua na tabela larga.
-- Roda depois de 002_transform.sql (precisa de steam.games para saber quais jogos ficaram)
DROP DICTIONARY IF EXISTS steam.companies_dict;
DROP TABLE IF EXISTS steam.companies;
DROP TABLE IF EXISTS steam.game_tags;
DROP TABLE IF EXISTS steam.game_packages;

-- No JSON, tags é {"Roguelike": 1200, "Pixel Graphics": 300}: o número são VOTOS da comunidade.
-- A tabela larga guarda só os nomes; aqui ficam os votos (quanto a tag "pega" naquele jogo)
CREATE TABLE steam.game_tags
(
    app_id  UInt32 COMMENT 'join com games.app_id',
    tag     LowCardinality(String),
    votes   UInt32 COMMENT 'votos da comunidade para a tag neste jogo',
    rank    UInt8 COMMENT 'posição da tag no jogo (1 = mais votada)'
)
ENGINE = MergeTree
ORDER BY (tag, app_id)
COMMENT 'jogo × tag com votos. Ex: tags que mais definem jogos de alta receita (JOIN games USING app_id WHERE rank <= 3)';

INSERT INTO steam.game_tags
SELECT
    app_id,
    kv.1 AS tag,
    kv.2 AS votes,
    -- o JSON já vem do mais votado para o menos votado
    toUInt8(least(idx, 255)) AS rank
FROM steam.games_raw
ARRAY JOIN
    JSONExtractKeysAndValues(raw, 'tags', 'UInt32') AS kv,
    arrayEnumerate(JSONExtractKeysAndValues(raw, 'tags', 'UInt32')) AS idx
WHERE app_id IN (SELECT app_id FROM steam.games);

-- Opções de compra na loja: edições, bundles, trilhas sonoras... (packages[].subs[])
CREATE TABLE steam.game_packages
(
    app_id   UInt32 COMMENT 'join com games.app_id',
    package  String COMMENT 'nome do pacote (ex: Buy Terraria)',
    option   String COMMENT 'opção de compra dentro do pacote (ex: edição deluxe)',
    price    Float32 COMMENT 'preço da opção no dia da coleta, em US$'
)
ENGINE = MergeTree
ORDER BY app_id
COMMENT 'jogo × opção de compra. Ex: jogos com mais edições vendem mais? (count() por app_id JOIN games)';

INSERT INTO steam.game_packages
SELECT
    app_id,
    JSONExtractString(pkg, 'title') AS package,
    JSONExtractString(sub, 'text')  AS option,
    JSONExtractFloat(sub, 'price')  AS price
FROM steam.games_raw
ARRAY JOIN JSONExtractArrayRaw(raw, 'packages') AS pkg
ARRAY JOIN JSONExtractArrayRaw(pkg, 'subs') AS sub
WHERE app_id IN (SELECT app_id FROM steam.games);

-- Dimensão pequena: uma linha por empresa (desenvolvedora e/ou publisher)
CREATE TABLE steam.companies
(
    name            String COMMENT 'join com arrayJoin(games.developers) ou arrayJoin(games.publishers)',
    developed       UInt32 COMMENT 'jogos que desenvolveu',
    published       UInt32 COMMENT 'jogos que publicou',
    self_published  UInt32 COMMENT 'jogos em que foi desenvolvedora e publisher (indie "de garagem")',
    first_year      UInt16 COMMENT 'ano do primeiro lançamento (veterana × estreante)',
    last_year       UInt16,
    revenue         Float64 COMMENT 'soma de est_revenue dos jogos em que participou'
)
ENGINE = MergeTree
ORDER BY name
COMMENT 'uma linha por empresa. Também está no dicionário companies_dict: dictGet(''steam.companies_dict'', ''first_year'', nome)';

INSERT INTO steam.companies
SELECT
    company AS name,
    countIf(role = 'dev')                    AS developed,
    countIf(role = 'pub')                    AS published,
    countIf(role = 'pub' AND has(developers, company)) AS self_published,
    min(release_year)                        AS first_year,
    max(release_year)                        AS last_year,
    -- um jogo conta uma vez por empresa, mesmo que ela seja dev e publisher
    sumIf(est_revenue, role = 'dev' OR NOT has(developers, company)) AS revenue
FROM
(
    SELECT company, 'dev' AS role, developers, release_year, est_revenue
    FROM steam.games ARRAY JOIN developers AS company
    UNION ALL
    SELECT company, 'pub' AS role, developers, release_year, est_revenue
    FROM steam.games ARRAY JOIN publishers AS company
)
WHERE company != ''
GROUP BY company;

-- Dicionário: a tabela fica em memória, e dictGet é um lookup por chave, sem JOIN.
-- Ideal para enriquecer uma dimensão pequena dentro de uma query grande
CREATE DICTIONARY steam.companies_dict
(
    name        String,
    developed   UInt32,
    published   UInt32,
    first_year  UInt16,
    revenue     Float64
)
PRIMARY KEY name
SOURCE(CLICKHOUSE(TABLE 'companies' DB 'steam'))
LAYOUT(COMPLEX_KEY_HASHED())
LIFETIME(0);
