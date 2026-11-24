"use client";

import { locales, messages, type Locale } from "@/lib/i18n/index.ts";
import { useI18n } from "./locale-provider";

// Bandeira + sigla no cabeçalho; ao abrir, o nome completo de cada idioma
export const LanguageSelect = () => {
  const { locale, setLocale, t } = useI18n();

  return (
    <label
      className="hover:bg-accent relative flex h-8 cursor-pointer items-center gap-1 rounded-md px-2 text-sm"
      title={t.header.language}
    >
      <span aria-hidden>{t.meta.flag}</span>
      <span className="text-muted-foreground text-xs font-medium">
        {t.meta.short}
      </span>
      <select
        aria-label={t.header.language}
        value={locale}
        onChange={(event) => setLocale(event.target.value as Locale)}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {locales.map((code) => (
          <option key={code} value={code}>
            {messages[code].meta.flag} {messages[code].meta.name}
          </option>
        ))}
      </select>
    </label>
  );
};
