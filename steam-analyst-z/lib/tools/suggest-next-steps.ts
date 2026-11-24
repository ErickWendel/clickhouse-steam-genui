import { tool } from "ai";
import { z } from "zod";

export const suggestNextStepsInput = z.object({
  followUps: z
    .array(
      z.object({
        label: z
          .string()
          .describe(
            "Texto curto do botão, no idioma da resposta (até 6 palavras)",
          ),
        prompt: z
          .string()
          .describe(
            "Pergunta completa enviada ao clicar, no idioma da resposta",
          ),
      }),
    )
    .min(2)
    .max(3)
    .describe(
      "Correlações interessantes para explorar a partir do resultado atual (outra métrica, outro recorte, comparação, evolução no tempo)",
    ),
  question: z
    .object({
      text: z
        .string()
        .describe(
          'Pergunta de sim/não ao usuário, ex: "Quer ver como esses publishers evoluíram por ano?"',
        ),
      yesPrompt: z
        .string()
        .describe("Pedido completo enviado se o usuário clicar em Sim"),
    })
    .optional()
    .describe(
      "Opcional: uma pergunta direta que o usuário responde com sim ou não",
    ),
});

export type SuggestNextStepsInput = z.infer<typeof suggestNextStepsInput>;

// Não consulta nada: a "execução" é desenhar os botões na UI.
// É a última tool da resposta (o loop do agente para depois dela).
export const suggestNextStepsTool = tool({
  description:
    "Depois de mostrar e comentar um gráfico, sugere próximos passos clicáveis e, se fizer sentido, uma pergunta de sim/não. Chame por último, depois do seu comentário.",
  inputSchema: suggestNextStepsInput,
  execute: async (input) => input,
  toModelOutput: () => ({
    type: "text",
    value: "Sugestões exibidas. Encerre a resposta.",
  }),
});
