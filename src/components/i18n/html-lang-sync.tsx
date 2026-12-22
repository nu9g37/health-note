"use client";

import { useLocale } from "next-intl";
import { useLayoutEffect } from "react";

/**
 * Keeps `<html lang>` synchronized with the resolved `next-intl` locale for
 * first-time `Accept-Language` visitors and after React Strict Mode clears
 * unmanaged `<html>` attributes in development.
 */
export function HtmlLangSync() {
  const locale = useLocale();

  useLayoutEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return null;
}
