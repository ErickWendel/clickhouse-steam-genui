"use client";

import { CircleXIcon } from "lucide-react";
import { useI18n } from "@/components/i18n/locale-provider";
import { SqlDetails } from "../sql-details";
import type { RunQueryOutput } from "../types";

type Failure = Extract<RunQueryOutput, { ok: false }>;

// Tentativa que falhou: card pequeno e recolhido. O modelo lê o erro e tenta de novo.
export const SqlAttempt = ({ output }: { output: Failure }) => {
  const { t } = useI18n();
  return (
    <div className="border-destructive/30 bg-destructive/5 my-2 space-y-1 rounded-md border px-3 py-2">
      <p className="text-destructive flex items-center gap-1.5 text-xs font-medium">
        <CircleXIcon className="size-3.5" />
        {output.gaveUp ? t.sql.gaveUp : t.sql.attemptFailed(output.attempt)}
      </p>
      {!output.gaveUp && (
        <p className="text-muted-foreground line-clamp-2 font-mono text-[11px]">
          {output.error}
        </p>
      )}
      <SqlDetails sql={output.sql} />
    </div>
  );
};
