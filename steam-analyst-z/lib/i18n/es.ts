import type { Messages } from "./pt-BR.ts";

export const es: Messages = {
  meta: {
    flag: "🇪🇸",
    name: "Español",
    short: "ES",
    intl: "es-ES",
    speech: "es-ES",
    modelLanguage: "español",
  },
  header: {
    title: "Steam Analyst · ClickHouse + Generative UI",
    theme: "Cambiar tema",
    language: "Idioma",
  },
  thread: {
    welcome: "Pregunta lo que quieras sobre ~120 mil juegos de Steam",
    placeholder: "Pregunta o haz clic en el micrófono…",
    discardRecording: "Descartar grabación",
    reasoning: "Razonamiento",
  },
  tool: {
    running: "Ejecutando la herramienta",
    waiting: "Esperando la herramienta",
    used: "Usó la herramienta",
    cancelled: "Herramienta cancelada",
    failed: "La herramienta falló",
    cancelledShort: "Cancelado",
    unfinished: "La consulta no terminó",
    loading: {
      rank_by: "Calculando el ranking en ClickHouse…",
      trend_over_time: "Agregando año por año…",
      compare_scatter: "Muestreando juegos en la base…",
      search_games: "Buscando juegos…",
      show_game: "Cargando la ficha del juego…",
      run_query: "Ejecutando SQL vía MCP…",
    },
  },
  card: {
    showSql: "Ver SQL",
    hideSql: "Ocultar SQL",
    params: "parámetros",
    rowsRead: "filas leídas",
    processed: "procesados",
    back: "Volver",
    cancel: "Cancelar",
    games: "juegos",
    topGames: "Top juegos",
    topGamesOf: "Top juegos de",
    noGames: "No se encontraron juegos.",
    clickBar: "Haz clic en una barra para ver los juegos",
    clickSlice: "Haz clic en una porción para ver los juegos",
    clickBarGame: "Haz clic en una barra para ver el juego",
    clickYear: "Haz clic en un año para ver los juegos",
    scatterHint:
      "Muestra hecha en la base · haz clic en un punto para ver el juego",
  },
  nextSteps: { title: "Explora también", yes: "Sí", no: "No" },
  sql: {
    clickToAsk: "Haz clic en un elemento para pedir detalles al agente",
    drillPrompt: (title: string, column: string, value: string) =>
      `Detalla "${value}" (${column}) del resultado "${title}": ¿qué juegos están detrás de este número?`,
    viaMcp: "SQL vía MCP",
    fixedOnAttempt: (n: number) => `corregido en el intento ${n}`,
    attemptFailed: (n: number) => `El intento ${n} falló`,
    gaveUp: "Límite de intentos alcanzado",
    rows: "filas",
    showTable: "ver tabla",
    hideTable: "ocultar tabla",
  },
  game: {
    free: "Gratis",
    price: "Precio",
    rating: "Valoración",
    reviews: "Reseñas",
    owners: "Propietarios",
    peak: "Pico simultáneo",
    playtime: "Tiempo medio",
    revenue: "Ingresos estimados",
  },
  metrics: {
    games: "Juegos",
    owners: "Propietarios estimados",
    revenue: "Ingresos estimados (US$)",
    reviews: "Reseñas",
    avg_rating: "Valoración ajustada media (%)",
    avg_price: "Precio medio (US$)",
    avg_playtime: "Tiempo de juego medio (h)",
    peak_ccu: "Pico de jugadores simultáneos",
  },
  dimensions: {
    genre: "Género",
    tag: "Etiqueta",
    category: "Categoría",
    publisher: "Editora",
    developer: "Desarrolladora",
    year: "Año",
    platform: "Plataforma",
    game: "Juego",
  },
  fields: {
    price: "Precio (US$)",
    rating: "Valoración ajustada (%)",
    owners: "Propietarios estimados",
    revenue: "Ingresos estimados (US$)",
    reviews: "Reseñas",
    playtime: "Tiempo de juego (h)",
    peak_ccu: "Pico de jugadores",
    metacritic: "Metacritic",
    achievements: "Logros",
    release_date: "Lanzamiento",
  },
  suggestions: [
    {
      title: "Logros vs tiempo de juego",
      label: "¿más logros enganchan más?",
      prompt:
        "¿Los juegos con más logros enganchan más al jugador? Correlaciona número de logros con tiempo medio de juego",
    },
    {
      title: "Tags que combinan",
      label: "¿qué va junto con roguelike?",
      prompt:
        "¿Qué tags aparecen más junto con roguelike? ¿Y cuál de esas combinaciones tiene el mayor ingreso estimado?",
    },
    {
      title: "Veteranas vs nuevas",
      label: "¿las editoras antiguas hacen mejores juegos?",
      prompt:
        "¿Las editoras veteranas (primer juego antes de 2010) hacen mejores juegos que las nuevas? Compara la valoración ajustada y el ingreso estimado medio",
    },
    {
      title: "Editoras más rentables",
      label: "con 10+ juegos",
      prompt:
        "¿Qué editoras con al menos 10 juegos tienen los mayores ingresos estimados medios por juego?",
    },
    {
      title: "Mejor mes",
      label: "para lanzar un indie",
      prompt:
        "¿Cuál es el mejor mes para lanzar un juego indie? Compara número de lanzamientos y valoración ajustada media por mes",
    },
    {
      title: "Panel completo",
      label: "de RPG en 3 gráficos",
      prompt:
        "Arma un panel sobre RPG con 3 gráficos: lanzamientos por año, top 10 juegos por ingresos estimados y precio vs valoración",
    },
  ],
};
