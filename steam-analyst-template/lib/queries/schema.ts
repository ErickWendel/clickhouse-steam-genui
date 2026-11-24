import { config } from "../../config.ts";
import { runQuery } from "../clickhouse/run-query.ts";

// Como as tabelas se ligam. O ClickHouse não tem foreign keys: as relações são documentação
// para o modelo escrever o JOIN certo, sem ter que adivinhar a chave
export const RELATIONS = [
  {
    from: "game_tags.app_id",
    to: "games.app_id",
    how: "JOIN steam.games g USING app_id",
  },
  {
    from: "game_packages.app_id",
    to: "games.app_id",
    how: "JOIN steam.games g USING app_id",
  },
  {
    from: "companies.name",
    to: "games.publishers / games.developers (arrays)",
    how: "FROM steam.games g ARRAY JOIN g.publishers AS pub JOIN steam.companies c ON c.name = pub",
  },
  {
    from: "companies_dict",
    to: "qualquer nome de empresa",
    how: "dictGet('steam.companies_dict', 'first_year', pub): lookup em memória, sem JOIN",
  },
  {
    from: "tag_pairs.tag_a / tag_b",
    to: "games.tags / game_tags.tag",
    how: "já agregada: WHERE tag_a = 'X' GROUP BY tag_b com sum(games)",
  },
] as const;

// Dicas de SQL do ClickHouse que modelos pequenos costumam errar
export const SQL_RULES = [
  "JOIN guarda a tabela da DIREITA em memória: deixe a menor à direita (ou filtre antes numa subquery)",
  "Para só filtrar por outra tabela, prefira IN (SELECT app_id FROM ...) a um JOIN",
  "Colunas Array: has(arr, 'x') para filtrar, ARRAY JOIN arr AS item (ou arrayJoin(arr)) para agrupar por item",
  "tag_pairs é SummingMergeTree: agregue sempre com sum() e GROUP BY",
  "Nomes de tag/gênero são exatos ('Rogue-like', 'Souls-like'). Na dúvida: replaceRegexpAll(lower(tag), '[^a-z0-9]', '') = 'roguelike'",
  "Zeros em peak_ccu, playtime_hours, owners_* e metacritic_score são 'sem dado': filtre com > 0",
  "Use LIMIT e aliases legíveis; um único SELECT por chamada",
] as const;

type ColumnRow = {
  table: string;
  name: string;
  type: string;
  comment: string;
};
type TableRow = { name: string; comment: string; rows: number | null };

export type SchemaTable = TableRow & {
  columns: { name: string; type: string; comment?: string }[];
};

// tabelas internas do ELT/MV que o agente não precisa ver
const HIDDEN = ["games_raw", "tag_pairs_mv"];

// Lê o schema do próprio ClickHouse (system.tables/system.columns): os COMMENTs dos
// .sql viram a documentação que o modelo recebe. Mudou o .sql, mudou o que o modelo vê
export const describeSchema = async ({
  tables,
  signal,
}: {
  tables?: string[];
  signal?: AbortSignal;
} = {}) => {
  const params = {
    db: config.clickhouse.database,
    hidden: HIDDEN,
    only: tables ?? [],
  };
  // system.tables chama a coluna de "name"; system.columns, de "table"
  const filterBy = (column: string) =>
    `database = {db:String} AND ${column} NOT IN {hidden:Array(String)}
     AND (empty({only:Array(String)}) OR ${column} IN {only:Array(String)})`;

  const [tableResult, columnResult] = await Promise.all([
    runQuery<TableRow>({
      sql: `SELECT name, comment, total_rows AS rows FROM system.tables
            WHERE ${filterBy("name")} ORDER BY name`,
      params,
      signal,
    }),
    runQuery<ColumnRow>({
      sql: `SELECT table, name, type, comment FROM system.columns
            WHERE ${filterBy("table")} ORDER BY table, position`,
      params,
      signal,
    }),
  ]);

  const schema: SchemaTable[] = tableResult.rows.map((table) => ({
    ...table,
    columns: columnResult.rows
      .filter((column) => column.table === table.name)
      .map(({ name, type, comment }) => ({
        name,
        type,
        ...(comment ? { comment } : {}),
      })),
  }));

  return {
    tables: schema,
    relations: RELATIONS,
    rules: SQL_RULES,
    stats: tableResult.stats,
  };
};
