"use client";

// Generative UI: cada tool do servidor (lib/tools) ganha um componente com o MESMO nome.
// As tools rodam no backend (type: 'backend'); aqui só dizemos como desenhar o resultado.
import type { ToolCallMessagePartProps, Toolkit } from "@assistant-ui/react";
import type { ComponentType } from "react";
import { RankChart } from "./charts/rank-chart";
import { ScatterChart } from "./charts/scatter-chart";
import { TrendChart } from "./charts/trend-chart";
import { GameSearch } from "./games/game-search";
import { GameShowcase } from "./games/game-showcase";
import { NextSteps } from "./next-steps";
import type { SuggestNextStepsInput } from "../../lib/tools/suggest-next-steps.ts";
import { SqlResult } from "./sql/sql-result";
import { ToolError, ToolLoading } from "./tool-card";
import { ToolFallback } from "@/components/assistant-ui/elements/tool-fallback.aui";
import { useI18n } from "@/components/i18n/locale-provider";
import type { Messages } from "@/lib/i18n/index.ts";

// erro de validação do zod, exceção da tool... vira texto legível
const errorMessage = (error: unknown, fallback: string): string => {
  if (typeof error === "string") return error;
  if (error && typeof error === "object") {
    const {
      message,
      errorText,
      error: inner,
    } = error as Record<string, unknown>;
    if (typeof errorText === "string") return errorText;
    if (typeof message === "string") return message;
    if (inner) return errorMessage(inner, fallback);
    return JSON.stringify(error);
  }
  return fallback;
};

// Igual ChatGPT/Claude: bloco recolhível "Usou a ferramenta: rank_by" (expande para ver os parâmetros)
// e, logo abaixo, o componente com o resultado. Também trata rodando, erro e cancelado.
type ToolKey = keyof Messages["tool"]["loading"];

const render = <T,>(Component: ComponentType<{ output: T }>, key: ToolKey) =>
  function ToolRender({
    toolName,
    args,
    result,
    status,
    isError,
  }: ToolCallMessagePartProps<Record<string, unknown>, T>) {
    const { t } = useI18n();
    const body = (() => {
      if (status.type === "running")
        return <ToolLoading label={t.tool.loading[key]} />;
      if (status.type === "incomplete") {
        return (
          <ToolError
            message={
              status.reason === "cancelled"
                ? t.tool.cancelledShort
                : errorMessage(status.error ?? t.tool.unfinished, t.tool.failed)
            }
          />
        );
      }
      if (isError || result === undefined)
        return <ToolError message={errorMessage(result, t.tool.failed)} />;
      return <Component output={result} />;
    })();

    return (
      <div className="mt-2">
        <ToolFallback.Root>
          <ToolFallback.Trigger
            toolName={toolName}
            status={status}
            isError={isError}
          />
          <ToolFallback.Content>
            <ToolFallback.Args argsText={JSON.stringify(args, null, 2)} />
          </ToolFallback.Content>
        </ToolFallback.Root>
        {body}
      </div>
    );
  };

// Próximos passos: sem moldura nem bloco "Usou a ferramenta", só os botões no fim da resposta
const NextStepsRender = ({
  result,
  status,
}: ToolCallMessagePartProps<SuggestNextStepsInput, SuggestNextStepsInput>) =>
  status.type === "complete" && result ? <NextSteps input={result} /> : null;

export const toolkit: Toolkit = {
  // TODO: registre cada tool do servidor (lib/tools) com o componente que desenha o resultado.
  // O NOME da chave precisa ser igual ao nome da tool em lib/tools/index.ts.
  // Exemplo:
  //   rank_by: {
  //     type: "backend",          // a tool roda no servidor; aqui só desenhamos
  //     display: "standalone",    // aparece fora do bloco de raciocínio
  //     render: render(RankChart, "rank_by"),
  //   },
  // Faltam: rank_by (RankChart), trend_over_time (TrendChart), compare_scatter (ScatterChart),
  //         search_games (GameSearch), show_game (GameShowcase) e
  //         suggest_next_steps (render: NextStepsRender)
  // Sem registro, o chat mostra o JSON cru da tool (é o "antes" da generative UI).

  // pronto: SQL livre via MCP
  run_query: {
    type: "backend",
    display: "standalone",
    render: render(SqlResult, "run_query"),
  },
};

// componentes prontos para você registrar acima
void [
  RankChart,
  TrendChart,
  ScatterChart,
  GameSearch,
  GameShowcase,
  NextStepsRender,
];
