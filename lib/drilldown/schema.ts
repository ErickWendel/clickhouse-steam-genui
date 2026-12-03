import { z } from "zod";
import { filtersSchema } from "../queries/filters.ts";

// What a chart click can ask /api/drilldown for
export const drilldownRequest = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("games"), filters: filtersSchema.default({}) }),
  z.object({ kind: z.literal("game"), appId: z.number().int().positive() }),
]);

export type DrilldownRequest = z.infer<typeof drilldownRequest>;
