// import { drilldownRequest } from "../../../lib/drilldown/schema.ts";
// import { getGame, searchGames } from "../../../lib/queries/games.ts";
import { isAllowedRequestContext } from "../request-context.ts";

export const runtime = "nodejs";

// Clique no gráfico = caminho rápido: sem LLM, direto no ClickHouse,
// reaproveitando as mesmas queries que as tools usam

export async function POST(req: Request) {
  if (!isAllowedRequestContext(req)) {
    return Response.json(
      { error: "Cross-origin requests are not allowed." },
      { status: 403 },
    );
  }

  // TODO 1: valide o corpo com drilldownRequest.safeParse(await req.json());
  //         se inválido, responda 400 com { error: parsed.error.message }
  // TODO 2: kind "game"  -> getGame({ appId, signal: req.signal })        (clique em ponto/card)
  //         kind "games" -> searchGames({ filters, sortBy: "reviews", signal: req.signal })
  //         (req.signal: se o usuário clicar em "cancelar", a query no ClickHouse é abortada)
  // TODO 3: responda Response.json({ kind, ...result }) -> rows, sql, params e stats para o rodapé
  return Response.json(
    { error: "TODO: implementar o drill-down (app/api/drilldown/route.ts)" },
    { status: 501 },
  );
}
