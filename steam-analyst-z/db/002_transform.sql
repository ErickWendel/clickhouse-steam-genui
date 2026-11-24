-- ELT: toda a limpeza acontece aqui, dentro do ClickHouse
TRUNCATE TABLE IF EXISTS steam.games;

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
    JSONExtractFloat(raw, 'price')                           AS price,
    -- o dataset não tem is_free confiável: preço zero = grátis
    JSONExtractBool(raw, 'is_free') OR price = 0             AS is_free,
    toUInt8(least(JSONExtractUInt(raw, 'required_age'), 255)) AS required_age,
    JSONExtractString(raw, 'short_description')              AS short_description,
    JSONExtractString(raw, 'header_image')                   AS header_image,
    JSONExtractBool(raw, 'windows')                          AS windows,
    JSONExtractBool(raw, 'mac')                              AS mac,
    JSONExtractBool(raw, 'linux')                            AS linux,
    toUInt8(least(JSONExtractUInt(raw, 'metacritic_score'), 100)) AS metacritic_score,
    pos                                                      AS positive,
    neg                                                      AS negative,
    pos + neg                                                AS total_reviews,
    if(pos + neg > 0, pos / (pos + neg), NULL)               AS rating,
    owners[1]                                                AS owners_min,
    owners[2]                                                AS owners_max,
    intDiv(owners[1] + owners[2], 2)                         AS owners_mid,
    JSONExtractUInt(raw, 'peak_ccu')                         AS peak_ccu,
    JSONExtractUInt(raw, 'achievements')                     AS achievements,
    JSONExtractUInt(raw, 'recommendations')                  AS recommendations,
    round(JSONExtractUInt(raw, 'median_playtime_forever') / 60, 1) AS playtime_hours,
    JSONExtract(raw, 'developers', 'Array(String)')          AS developers,
    JSONExtract(raw, 'publishers', 'Array(String)')          AS publishers,
    JSONExtract(raw, 'genres', 'Array(String)')              AS genres,
    JSONExtract(raw, 'categories', 'Array(String)')          AS categories,
    tag_list                                                 AS tags,
    arrayFilter(x -> x != '', language_list)                 AS languages
FROM steam.games_raw
-- fora: sem nome, sem data válida e builds de teste sem desenvolvedora ("Playtest")
WHERE name != '' AND release_year >= 1997 AND notEmpty(developers);

OPTIMIZE TABLE steam.games FINAL;
