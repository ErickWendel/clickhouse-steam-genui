import {
  convertToModelMessages,
  stepCountIs,
  streamText,
  type UIMessage,
} from "ai";
import { config } from "../../../config.ts";
import { finishedWithSuggestions } from "../../../lib/agent/stop-conditions.ts";
import { getModel } from "../../../lib/llm.ts";
import { createTools } from "../../../lib/tools/index.ts";
import { getSystemPrompt } from "../../../prompts/v1/system.ts";
import { isAllowedRequestContext } from "../request-context.ts";

export const runtime = "nodejs"; // o MCP via stdio precisa iniciar um processo
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!isAllowedRequestContext(req)) {
    return Response.json(
      { error: "Cross-origin requests are not allowed." },
      { status: 403 },
    );
  }

  // locale vem do seletor de idioma da interface (pt-BR, en ou es)
  const { messages, locale }: { messages: UIMessage[]; locale?: string } =
    await req.json();
  const tools = await createTools();

  const result = streamText({
    ...getModel(),
    system: getSystemPrompt(locale),
    messages: await convertToModelMessages(messages, { tools }),
    tools,
    temperature: config.llm.temperature,
    // o loop do agente: erro no SQL volta para o modelo, que corrige e tenta de novo
    // para no limite de passos OU quando já comentou e sugeriu os próximos passos
    stopWhen: [stepCountIs(config.llm.maxSteps), finishedWithSuggestions],
    // botão cancelar no navegador -> req.signal -> LLM, tools e queries no ClickHouse
    abortSignal: req.signal,
  });

  return result.toUIMessageStreamResponse({
    onError: (error) =>
      error instanceof Error ? error.message : String(error),
  });
}
