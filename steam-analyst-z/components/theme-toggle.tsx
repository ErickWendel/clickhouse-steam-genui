"use client";

import { MoonIcon, SunIcon } from "lucide-react";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { useI18n } from "@/components/i18n/locale-provider";

// Alterna a classe .dark no <html> e lembra a escolha (o script em app/layout.tsx reaplica no carregamento)
const toggleTheme = () => {
  const isDark = document.documentElement.classList.toggle("dark");
  try {
    localStorage.setItem("theme", isDark ? "dark" : "light");
  } catch {}
};

export const ThemeToggle = () => {
  const { t } = useI18n();
  return (
    <TooltipIconButton
      tooltip={t.header.theme}
      side="bottom"
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      className="size-8"
    >
      {/* os dois ícones ficam no DOM e o CSS escolhe: nada depende de estado no servidor */}
      <SunIcon className="size-4 dark:hidden" />
      <MoonIcon className="hidden size-4 dark:block" />
    </TooltipIconButton>
  );
};
