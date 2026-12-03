"use client";

import { SparklesIcon } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useI18n } from "@/components/i18n/locale-provider";
import { config } from "@/config.ts";
import { modelLabel } from "@/lib/model-label.ts";

// Like ChatGPT's model name in the toolbar: the main model from config.ts, and on hover the
// whole fallback order OpenRouter uses when the main one is down or rate limited
export const ModelBadge = () => {
  const { t } = useI18n();
  const [main, ...fallbacks] = config.llm.models.map(modelLabel);
  if (!main) return null;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger
          render={
            <span
              className="hover:bg-accent flex cursor-default items-center gap-1.5 rounded-md px-2 py-1 text-sm transition-colors"
              aria-label={`${t.header.model}: ${main.name}`}
            />
          }
        >
          <SparklesIcon className="text-muted-foreground size-3.5" />
          <span className="font-medium">{main.name}</span>
          {main.free && (
            <span className="text-muted-foreground rounded border px-1 text-[10px] tracking-wide uppercase">
              {t.header.free}
            </span>
          )}
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-xs text-left">
          {/* the tooltip lays its children out in a row: keep them stacked */}
          <div className="flex flex-col">
            <p className="font-medium">
              {t.header.model}: {main.id}
            </p>
            {fallbacks.length > 0 && (
              <>
                <p className="mt-1.5 opacity-80">{t.header.fallback}</p>
                <ol className="mt-0.5 list-decimal pl-4 opacity-80">
                  {fallbacks.map((model) => (
                    <li key={model.id}>{model.id}</li>
                  ))}
                </ol>
              </>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};
