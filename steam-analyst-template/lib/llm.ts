import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { config } from "../config.ts";

const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY,
  headers: { "X-Title": config.llm.appTitle },
});

// Modelo principal + fallback automático do OpenRouter (se um cair ou bater rate limit)
export const getModel = (models: string[] = config.llm.models) => ({
  model: openrouter.chat(models[0]),
  providerOptions: {
    openrouter: { models, provider: config.llm.provider },
  },
});
