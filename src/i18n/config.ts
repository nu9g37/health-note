export const SUPPORTED_LOCALES = ["en", "th"] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

const INTL_LOCALES: Record<Locale, string> = {
  en: "en-US",
  th: "th-TH",
};

/** Maps an app locale to its `Intl` BCP 47 tag (Thai defaults to Buddhist Era via `th-TH`). */
export function getIntlLocale(locale: string): string {
  return isLocale(locale) ? INTL_LOCALES[locale] : INTL_LOCALES[DEFAULT_LOCALE];
}

export const LOCALE_COOKIE_NAME = "locale";

export const LOCALE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export function isLocale(value: string | null | undefined): value is Locale {
  return (
    typeof value === "string" &&
    (SUPPORTED_LOCALES as readonly string[]).includes(value)
  );
}

/**
 * Picks the best supported locale from an HTTP `Accept-Language` header,
 * falling back to `DEFAULT_LOCALE` when no supported language matches.
 */
export function resolveLocaleFromAcceptLanguage(
  headerValue: string | null | undefined,
): Locale {
  if (!headerValue) return DEFAULT_LOCALE;

  const candidates = headerValue
    .split(",")
    .map((entry, index) => {
      const [rawTag, ...params] = entry.trim().split(";");
      const tag = rawTag?.trim().toLowerCase() ?? "";
      let q = 1;
      for (const param of params) {
        const [key, val] = param.trim().split("=");
        if (key?.trim().toLowerCase() === "q") {
          const parsed = Number(val);
          q = Number.isFinite(parsed) ? parsed : 0;
        }
      }
      return { tag, q, index };
    })
    .filter((entry) => entry.tag.length > 0 && entry.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);

  for (const { tag } of candidates) {
    if (isLocale(tag)) return tag;
    const base = tag.split("-")[0];
    if (isLocale(base)) return base;
  }

  return DEFAULT_LOCALE;
}

/**
 * Inline script run synchronously in `<head>` before first paint to keep
 * `<html lang>` aligned with the saved locale cookie while the root shell is
 * prerendered under Cache Components.
 */
export const LOCALE_INIT_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|; )${LOCALE_COOKIE_NAME}=(en|th)(?:;|$)/);if(m){document.documentElement.lang=m[1]}}catch(e){}})()`;
