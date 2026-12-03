-- Tables related to steam.games, so the agent can JOIN when the question needs it.
-- ClickHouse rule: only split out what has a DIFFERENT grain (game × tag, game × package)
-- or is a small dimension (companies). Everything else stays in the wide table.
-- Runs after 002_transform.sql (it needs steam.games to know which games were kept)
DROP DICTIONARY IF EXISTS steam.companies_dict;
DROP TABLE IF EXISTS steam.companies;
DROP TABLE IF EXISTS steam.game_tags;
DROP TABLE IF EXISTS steam.game_packages;

-- In the JSON, tags is {"Roguelike": 1200, "Pixel Graphics": 300}: the numbers are community VOTES.
-- The wide table keeps only the names; the votes live here (how strongly the tag fits that game)
CREATE TABLE steam.game_tags
(
    app_id  UInt32 COMMENT 'join with games.app_id',
    tag     LowCardinality(String),
    votes   UInt32 COMMENT 'community votes for the tag on this game',
    rank    UInt8 COMMENT 'position of the tag on the game (1 = most voted)'
)
ENGINE = MergeTree
ORDER BY (tag, app_id)
COMMENT 'game × tag with votes. E.g. tags that best define high-revenue games (JOIN games USING app_id WHERE rank <= 3)';

INSERT INTO steam.game_tags
SELECT
    app_id,
    kv.1 AS tag,
    kv.2 AS votes,
    -- the JSON is already ordered from most to least voted
    toUInt8(least(idx, 255)) AS rank
FROM steam.games_raw
ARRAY JOIN
    JSONExtractKeysAndValues(raw, 'tags', 'UInt32') AS kv,
    arrayEnumerate(JSONExtractKeysAndValues(raw, 'tags', 'UInt32')) AS idx
WHERE app_id IN (SELECT app_id FROM steam.games);

-- Purchase options in the store: editions, bundles, soundtracks... (packages[].subs[])
CREATE TABLE steam.game_packages
(
    app_id   UInt32 COMMENT 'join with games.app_id',
    package  String COMMENT 'package name (e.g. Buy Terraria)',
    option   String COMMENT 'purchase option inside the package (e.g. deluxe edition)',
    price    Float32 COMMENT 'price of the option on the day the data was collected, in US$'
)
ENGINE = MergeTree
ORDER BY app_id
COMMENT 'game × purchase option. E.g. do games with more editions sell more? (count() per app_id JOIN games)';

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

-- Small dimension: one row per company (developer and/or publisher)
CREATE TABLE steam.companies
(
    name            String COMMENT 'join with arrayJoin(games.developers) or arrayJoin(games.publishers)',
    developed       UInt32 COMMENT 'games it developed',
    published       UInt32 COMMENT 'games it published',
    self_published  UInt32 COMMENT 'games where it was both developer and publisher (self-published indie)',
    first_year      UInt16 COMMENT 'year of the first release (veteran × newcomer)',
    last_year       UInt16,
    revenue         Float64 COMMENT 'sum of est_revenue for the games it worked on'
)
ENGINE = MergeTree
ORDER BY name
COMMENT 'one row per company. Also available in the companies_dict dictionary: dictGet(''steam.companies_dict'', ''first_year'', name)';

INSERT INTO steam.companies
SELECT
    company AS name,
    countIf(role = 'dev')                    AS developed,
    countIf(role = 'pub')                    AS published,
    countIf(role = 'pub' AND has(developers, company)) AS self_published,
    min(release_year)                        AS first_year,
    max(release_year)                        AS last_year,
    -- a game counts once per company, even when it is both dev and publisher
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

-- Dictionary: the table stays in memory, and dictGet is a key lookup, no JOIN.
-- Ideal for enriching a small dimension inside a large query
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
