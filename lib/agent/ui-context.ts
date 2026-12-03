import { z } from "zod";
import { filtersSchema } from "../queries/filters.ts";

// Drill-downs the user opened by clicking (no LLM involved), sent with the next message.
// It comes from the browser, so it is validated and trimmed like any other input.
export const uiContextEntry = z.object({
  messageId: z.string().max(100),
  label: z.string().max(200),
  filters: filtersSchema.optional().catch(undefined),
  games: z.array(z.string().max(200)).max(5).default([]),
});

export type UiContextEntry = z.infer<typeof uiContextEntry>;

export const uiContextSchema = z.array(uiContextEntry).max(5).catch([]);

// Keeps only the clicks made on messages of the thread being sent
export const recentClicks = (
  raw: unknown,
  messageIds: Set<string>,
): Omit<UiContextEntry, "messageId">[] =>
  uiContextSchema
    .parse(raw ?? [])
    .filter((entry) => messageIds.has(entry.messageId))
    .map(({ messageId: _, ...entry }) => entry);
