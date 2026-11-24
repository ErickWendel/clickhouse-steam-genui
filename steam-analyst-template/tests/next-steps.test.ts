import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { finishedWithSuggestions } from "../lib/agent/stop-conditions.ts";
import {
  suggestNextStepsInput,
  suggestNextStepsTool,
} from "../lib/tools/suggest-next-steps.ts";

const followUps = [
  { label: "Por ano", prompt: "Como esses publishers evoluíram por ano?" },
  { label: "Avaliação", prompt: "Qual a avaliação média desses publishers?" },
];

type Step = { text: string; toolCalls: { toolName: string }[] };
const stop = (steps: Step[]) =>
  finishedWithSuggestions({ steps } as unknown as Parameters<
    typeof finishedWithSuggestions
  >[0]);

describe("suggest_next_steps: próximos passos e pergunta de sim/não (sem LLM)", () => {
  it("exige 2 a 3 sugestões; a pergunta de sim/não é opcional", () => {
    assert.equal(
      suggestNextStepsInput.safeParse({ followUps: followUps.slice(0, 1) })
        .success,
      false,
    );
    assert.equal(suggestNextStepsInput.safeParse({ followUps }).success, true);
    assert.equal(
      suggestNextStepsInput.safeParse({
        followUps,
        question: { text: "Quer ver por ano?", yesPrompt: "Mostre por ano" },
      }).success,
      true,
    );
  });

  it("devolve as sugestões para a UI e só um aviso curto para o modelo", async () => {
    const input = { followUps };
    const output = await suggestNextStepsTool.execute!(input, {
      toolCallId: "t",
      messages: [],
    } as never);
    assert.deepEqual(output, input);

    const toModel = suggestNextStepsTool.toModelOutput!({
      toolCallId: "t",
      input,
      output,
    } as never);
    assert.equal((toModel as { type: string }).type, "text");
  });

  it("o loop para quando o modelo já comentou e sugeriu os próximos passos", () => {
    const chart = { text: "", toolCalls: [{ toolName: "rank_by" }] };
    const comment = {
      text: "EA lidera.",
      toolCalls: [{ toolName: "suggest_next_steps" }],
    };
    assert.equal(stop([chart, comment]), true);
  });

  it("não para se sugeriu antes de comentar (o modelo ainda precisa escrever)", () => {
    const early = {
      text: "",
      toolCalls: [{ toolName: "rank_by" }, { toolName: "suggest_next_steps" }],
    };
    assert.equal(stop([early]), false);
    assert.equal(
      stop([{ text: "texto", toolCalls: [{ toolName: "rank_by" }] }]),
      false,
    );
  });
});
