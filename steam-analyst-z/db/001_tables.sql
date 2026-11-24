CREATE DATABASE IF NOT EXISTS steam;

-- Camada "raw" do ELT: o Node só transporta, sem nenhuma lógica.
-- Cada linha é um jogo do games.json, guardado como texto JSON.
CREATE TABLE IF NOT EXISTS steam.games_raw
(
    app_id UInt32,
    raw    String CODEC(ZSTD(3))
)
ENGINE = MergeTree
ORDER BY app_id;

-- Camada tipada e limpa: preenchida por 002_transform.sql
CREATE TABLE IF NOT EXISTS steam.games
(
    app_id             UInt32,
    name               String,
    release_date       Date,
    release_year       UInt16,
    price              Float32,
    is_free            Bool,
    required_age       UInt8,
    short_description  String,
    header_image       String,
    windows            Bool,
    mac                Bool,
    linux              Bool,
    metacritic_score   UInt8,
    positive           UInt32,
    negative           UInt32,
    total_reviews      UInt32,
    rating             Nullable(Float32),
    owners_min         UInt64,
    owners_max         UInt64,
    owners_mid         UInt64,
    peak_ccu           UInt32,
    achievements       UInt32,
    recommendations    UInt32,
    playtime_hours     Float32,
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
