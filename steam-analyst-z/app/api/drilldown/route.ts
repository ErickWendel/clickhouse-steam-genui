import { drilldownRequest } from "../../../lib/drilldown/schema.ts";
import { getGame, searchGames } from "../../../lib/queries/games.ts";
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

  const parsed = drilldownRequest.safeParse(await req.json());
  if (!parsed.success)
    return Response.json({ error: parsed.error.message }, { status: 400 });

  const input = parsed.data;
  const result =
    input.kind === "game"
      ? await getGame({ appId: input.appId, signal: req.signal })
      : await searchGames({
          filters: input.filters,
          sortBy: "reviews",
          signal: req.signal,
        });

  return Response.json({ kind: input.kind, ...result });
}
