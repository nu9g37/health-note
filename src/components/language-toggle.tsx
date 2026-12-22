"use client";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { setLocale } from "@/actions/locale";
import { isLocale, SUPPORTED_LOCALES, type Locale } from "@/i18n/config";

function ChevronDownIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M6 8l4 4 4-4"
      />
    </svg>
  );
}

/** Dropdown language selector that persists the locale cookie and refreshes SSR content. */
export function LanguageToggle() {
  const selectId = useId();
  const locale = useLocale() as Locale;
  const t = useTranslations("settings.language");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleChange(nextLocale: string) {
    if (!isLocale(nextLocale) || nextLocale === locale || isPending) return;
    setError(null);

    startTransition(async () => {
      try {
        const result = await setLocale(nextLocale);
        if (!result.ok) {
          setError(t("error"));
          return;
        }
        document.documentElement.lang = nextLocale;
        router.refresh();
      } catch {
        setError(t("error"));
      }
    });
  }

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <div className="relative">
        <select
          id={selectId}
          value={locale}
          disabled={isPending}
          aria-label={t("ariaLabel")}
          onChange={(event) => handleChange(event.target.value)}
          className="cursor-pointer appearance-none rounded-lg border border-border bg-background py-1.5 pl-3 pr-8 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {SUPPORTED_LOCALES.map((option) => (
            <option
              key={option}
              value={option}
              className="bg-surface text-foreground"
            >
              {t(`options.${option}`)}
            </option>
          ))}
        </select>
        <ChevronDownIcon />
      </div>
      {error && (
        <p role="alert" className="text-right text-xs text-accent-text">
          {error}
        </p>
      )}
    </div>
  );
}
