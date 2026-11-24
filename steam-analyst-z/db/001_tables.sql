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

-- A tabela limpa (steam.games) é criada e preenchida por 002_transform.sql
