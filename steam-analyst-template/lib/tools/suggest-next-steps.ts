import { tool } from "ai";
import { z } from "zod";

// TODO 1: schema de entrada (zod):
//   - followUps: array de 2 a 3 itens { label (texto curto do botão), prompt (pergunta completa) }
//       -> correlações interessantes a partir do resultado (outra métrica, recorte, comparação, evolução)
//   - question: { text (pergunta de sim/não), yesPrompt (pedido enviado no "Sim") } opcional
export const suggestNextStepsInput = z.object({
  followUps: z.array(z.object({ label: z.string(), prompt: z.string() })),
  question: z.object({ text: z.string(), yesPrompt: z.string() }).optional(),
});

export type SuggestNextStepsInput = z.infer<typeof suggestNextStepsInput>;

// Esta tool não consulta nada: a "execução" é desenhar os botões na UI.
export const suggestNextStepsTool = tool({
  description:
    "Depois de mostrar e comentar um gráfico, sugere próximos passos clicáveis e, se fizer sentido, uma pergunta de sim/não. Chame por último, depois do seu comentário.",
  inputSchema: suggestNextStepsInput,
  // TODO 2: execute -> devolva o próprio input (é ele que a UI desenha)
  execute: async (_input): Promise<SuggestNextStepsInput> => {
    throw new Error(
      "TODO: implementar suggest_next_steps (lib/tools/suggest-next-steps.ts)",
    );
  },
  // TODO 3: toModelOutput -> só um aviso curto, para o modelo encerrar a resposta:
  //   () => ({ type: "text", value: "Sugestões exibidas. Encerre a resposta." })
});
