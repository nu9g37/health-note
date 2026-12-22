import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  DEFAULT_LOCALE,
  getIntlLocale,
  isLocale,
  resolveLocaleFromAcceptLanguage,
  SUPPORTED_LOCALES,
} from "@/i18n/config";

function flattenMessages(
  obj: Record<string, unknown>,
  prefix = "",
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      Object.assign(
        out,
        flattenMessages(value as Record<string, unknown>, fullKey),
      );
    } else {
      if (typeof value !== "string") {
        assert.fail(`Expected string message at "${fullKey}"`);
      }
      out[fullKey] = value;
    }
  }
  return out;
}

function extractPlaceholders(message: string): string[] {
  const vars = new Set<string>();
  for (const match of message.matchAll(/\{([a-zA-Z0-9_]+)(?:,|\})/g)) {
    vars.add(match[1]);
  }
  return [...vars].sort();
}

describe("i18n config", () => {
  it("validates supported locales and maps Intl tags", () => {
    assert.equal(isLocale("en"), true);
    assert.equal(isLocale("th"), true);
    assert.equal(isLocale("fr"), false);
    assert.equal(isLocale(null), false);
    assert.equal(isLocale(undefined), false);

    assert.equal(getIntlLocale("en"), "en-US");
    assert.equal(getIntlLocale("th"), "th-TH");
    assert.equal(getIntlLocale("fr"), "en-US");
  });

  it("resolves Accept-Language headers with quality weights and fallbacks", () => {
    assert.equal(resolveLocaleFromAcceptLanguage(null), DEFAULT_LOCALE);
    assert.equal(resolveLocaleFromAcceptLanguage("th-TH,th;q=0.9,en;q=0.8"), "th");
    assert.equal(resolveLocaleFromAcceptLanguage("fr-FR;q=0.9,th;q=0.5"), "th");
    assert.equal(
      resolveLocaleFromAcceptLanguage("th;q=0.4,en-GB;q=0.9"),
      "en",
    );
    assert.equal(resolveLocaleFromAcceptLanguage("ja,ko;q=0.8"), DEFAULT_LOCALE);
    assert.equal(resolveLocaleFromAcceptLanguage("th;q=0,en;q=0.5"), "en");
  });
});

describe("i18n messages", () => {
  const catalogs = Object.fromEntries(
    SUPPORTED_LOCALES.map((locale) => {
      const filePath = path.resolve(process.cwd(), "messages", `${locale}.json`);
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as Record<
        string,
        unknown
      >;
      return [locale, flattenMessages(parsed)];
    }),
  ) as Record<(typeof SUPPORTED_LOCALES)[number], Record<string, string>>;

  it("keeps identical keys, non-empty values, and matching ICU placeholders", () => {
    const baseline = catalogs[DEFAULT_LOCALE];
    const baselineKeys = Object.keys(baseline).sort();

    for (const locale of SUPPORTED_LOCALES) {
      const current = catalogs[locale];
      assert.deepEqual(
        Object.keys(current).sort(),
        baselineKeys,
        `Key mismatch for locale "${locale}"`,
      );

      for (const key of baselineKeys) {
        assert.ok(
          current[key].trim().length > 0,
          `Empty message for "${locale}.${key}"`,
        );
        assert.deepEqual(
          extractPlaceholders(current[key]),
          extractPlaceholders(baseline[key]),
          `Placeholder mismatch for "${locale}.${key}"`,
        );
      }
    }
  });
});
