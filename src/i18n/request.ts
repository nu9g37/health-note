import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import {
  isLocale,
  LOCALE_COOKIE_NAME,
  resolveLocaleFromAcceptLanguage,
  type Locale,
} from "./config";

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get(LOCALE_COOKIE_NAME)?.value;

  let locale: Locale;
  if (isLocale(cookieLocale)) {
    locale = cookieLocale;
  } else {
    const requestHeaders = await headers();
    locale = resolveLocaleFromAcceptLanguage(
      requestHeaders.get("accept-language"),
    );
  }

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
