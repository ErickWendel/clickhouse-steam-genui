-- ELT: toda a limpeza acontece aqui, dentro do ClickHouse.
-- Recria a tabela limpa a partir de games_raw (rodar de novo = reconstruir, sem reingerir)
DROP TABLE IF EXISTS steam.games;

CREATE TABLE steam.games
(
    app_id             UInt32,
    name               String,
    release_date       Date,
    release_year       UInt16,
    price              Float32,  -- preço cheio (sem o desconto do dia da coleta)
    price_current      Float32,  -- preço no dia da coleta
    discount           UInt8,    -- % de desconto no dia da coleta
    is_free            Bool,
    required_age       UInt8,
    short_description  String,
    header_image       String,
    windows            Bool,
    mac                Bool,
    linux              Bool,
    platforms          Array(LowCardinality(String)),
    metacritic_score   UInt8,
    positive           UInt32,
    negative           UInt32,
    total_reviews      UInt32,
    rating             Nullable(Float32),  -- % de reviews positivas (bruto)
    score              Nullable(Float32),  -- nota ajustada pelo nº de reviews (fórmula do SteamDB)
    -- receita estimada pelo método Boxleiter: donos ≈ reviews × 30 (o dataset não tem receita,
    -- e o SteamSpy só dá faixas de donos, que empatam muitos jogos)
    est_revenue        Float64,
    owners_min         UInt64,             -- 0 = sem dado do SteamSpy
    owners_max         UInt64,
    owners_mid         UInt64,
    peak_ccu           UInt32,             -- 0 = sem dado (o SteamSpy não mede todos os jogos)
    achievements       UInt32,
    recommendations    UInt32,
    playtime_hours     Float32,            -- mediana; 0 = sem dado
    developers         Array(String),
    publishers         Array(String),
    genres             Array(LowCardinality(String)),
    categories         Array(LowCardinality(String)),
    tags               Array(LowCardinality(String)),
    languages          Array(LowCardinality(String)),

    -- índices de "pulo": ajudam filtros como has(genres, 'RPG')
    INDEX idx_genres genres TYPE bloom_filter GRANULARITY 4,
    INDEX idx_tags   tags   TYPE bloom_filter GRANULARITY 4
)
ENGINE = MergeTree
ORDER BY (release_year, app_id);

INSERT INTO steam.games
WITH
    -- release_date pode vir como texto ("Oct 21, 2008") ou como objeto {date, coming_soon}
    if(JSONType(raw, 'release_date') = 'Object',
       JSONExtractString(raw, 'release_date', 'date'),
       JSONExtractString(raw, 'release_date')) AS release_text,
    toDate(parseDateTimeBestEffortOrZero(release_text)) AS parsed_date,

    -- "20000 - 50000" -> [20000, 50000]
    arrayMap(x -> toUInt64OrZero(trim(x)),
             splitByString(' - ', JSONExtractString(raw, 'estimated_owners'))) AS owners,

    JSONExtractUInt(raw, 'positive') AS pos,
    JSONExtractUInt(raw, 'negative') AS neg,
    if(pos + neg > 0, pos / (pos + neg), NULL) AS raw_rating,

    -- o "price" do dataset já vem COM o desconto do dia (Terraria: 4.99 com 50% off).
    -- Preço cheio = preço / (1 - desconto)
    JSONExtractFloat(raw, 'price') AS current_price,
    toUInt8(least(JSONExtractUInt(raw, 'discount'), 99)) AS discount_pct,
    current_price / (1 - discount_pct / 100) AS raw_full_price,
    -- a divisão dá centavos tortos (4.99 / 0.5 = 9.98): volta para o ".99" da Steam se estiver perto
    if(discount_pct > 0 AND abs(ceil(raw_full_price) - 0.01 - raw_full_price) < 0.05,
       ceil(raw_full_price) - 0.01,
       round(raw_full_price, 2)) AS full_price,

    JSONExtract(raw, 'genres', 'Array(String)') AS genre_list,

    -- tags é um objeto {"Indie": 120, "RPG": 80}: as chaves viram um Array
    if(JSONType(raw, 'tags') = 'Array',
       JSONExtract(raw, 'tags', 'Array(String)'),
       JSONExtractKeys(raw, 'tags')) AS tag_list,

    -- idiomas podem vir como lista ou como texto separado por vírgula
    if(JSONType(raw, 'supported_languages') = 'Array',
       JSONExtract(raw, 'supported_languages', 'Array(String)'),
       splitByRegexp(',\\s*', JSONExtractString(raw, 'supported_languages'))) AS language_list
SELECT
    app_id,
    JSONExtractString(raw, 'name')                           AS name,
    parsed_date                                              AS release_date,
    toYear(parsed_date)                                      AS release_year,
    full_price                                               AS price,
    current_price                                            AS price_current,
    discount_pct                                             AS discount,
    -- o dataset não tem is_free: é grátis se for do gênero Free To Play, ou se custa 0
    -- e tem pacote na loja (sem pacote = fora de venda, ex: GTA V Legacy -> preço desconhecido)
    has(genre_list, 'Free To Play')
      OR (current_price = 0 AND notEmpty(JSONExtractArrayRaw(raw, 'packages'))) AS is_free,
    toUInt8(least(JSONExtractUInt(raw, 'required_age'), 255)) AS required_age,
    JSONExtractString(raw, 'short_description')              AS short_description,
    JSONExtractString(raw, 'header_image')                   AS header_image,
    JSONExtractBool(raw, 'windows')                          AS windows,
    JSONExtractBool(raw, 'mac')                              AS mac,
    JSONExtractBool(raw, 'linux')                            AS linux,
    arrayFilter(x -> x != '', [if(windows, 'Windows', ''), if(mac, 'Mac', ''), if(linux, 'Linux', '')]) AS platforms,
    toUInt8(least(JSONExtractUInt(raw, 'metacritic_score'), 100)) AS metacritic_score,
    pos                                                      AS positive,
    neg                                                      AS negative,
    pos + neg                                                AS total_reviews,
    raw_rating                                               AS rating,
    -- nota ajustada do SteamDB: puxa para 50% quem tem poucas reviews.
    -- 96 positivas / 0 negativas: 100% -> ~87%. CS2 (8,8 mi, 86,7%) continua ~86%
    if(pos + neg > 0, raw_rating - (raw_rating - 0.5) * pow(2, -log10(pos + neg + 1)), NULL) AS score,
    -- jogos grátis ou sem preço conhecido: 0 (a receita deles vem de microtransações, fora do dataset)
    if(is_free OR full_price = 0, 0, (pos + neg) * 30 * full_price) AS est_revenue,
    owners[1]                                                AS owners_min,
    owners[2]                                                AS owners_max,
    intDiv(owners[1] + owners[2], 2)                         AS owners_mid,
    JSONExtractUInt(raw, 'peak_ccu')                         AS peak_ccu,
    JSONExtractUInt(raw, 'achievements')                     AS achievements,
    JSONExtractUInt(raw, 'recommendations')                  AS recommendations,
    round(JSONExtractUInt(raw, 'median_playtime_forever') / 60, 1) AS playtime_hours,
    JSONExtract(raw, 'developers', 'Array(String)')          AS developers,
    JSONExtract(raw, 'publishers', 'Array(String)')          AS publishers,
    genre_list                                               AS genres,
    JSONExtract(raw, 'categories', 'Array(String)')          AS categories,
    tag_list                                                 AS tags,
    arrayFilter(x -> x != '', language_list)                 AS languages
FROM steam.games_raw
-- fora: sem nome, sem data válida, builds de teste sem desenvolvedora ("Playtest")
-- e lançamentos com data no futuro
WHERE name != '' AND release_year >= 1997 AND notEmpty(developers) AND release_date <= today();

OPTIMIZE TABLE steam.games FINAL;
