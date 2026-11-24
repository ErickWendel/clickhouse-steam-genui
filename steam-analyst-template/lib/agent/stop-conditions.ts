import type { StopCondition, ToolSet } from "ai";

// Para o loop do agente quando ele já comentou o resultado e mostrou os próximos passos.
// Sem isso, depois de suggest_next_steps viria mais uma chamada ao LLM só para encerrar.
// Se o modelo sugerir antes de comentar, o loop continua para ele escrever o comentário.
export const finishedWithSuggestions: StopCondition<ToolSet> = ({ steps }) => {
  const suggested = steps
    .at(-1)
    ?.toolCalls.some((call) => call.toolName === "suggest_next_steps");
  const commented = steps.some((step) => step.text.trim().length > 0);
  return Boolean(suggested && commented);
};
