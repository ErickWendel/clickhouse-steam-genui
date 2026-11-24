"use client";

import { useI18n } from "@/components/i18n/locale-provider";
import { ToolCard } from "../tool-card";
import type { GameShowcaseOutput } from "../types";
import { GameDetailView } from "./game-detail";

// Pergunta sobre UM jogo -> só a ficha dele (sem ranking)
export const GameShowcase = ({ output }: { output: GameShowcaseOutput }) => {
  const { t } = useI18n();
  return (
    <ToolCard
      title={output.title}
      stats={output.stats}
      sql={output.sql}
      params={output.params}
    >
      {output.game ? (
        <GameDetailView game={output.game} />
      ) : (
        <p className="text-muted-foreground text-sm">{t.card.noGames}</p>
      )}
    </ToolCard>
  );
};
