"use server";

import { cookies, headers } from "next/headers";
import {
  isLocale,
  LOCALE_COOKIE_MAX_AGE_SECONDS,
  LOCALE_COOKIE_NAME,
} from "@/i18n/config";
import { parseLoopbackOrigin } from "@/lib/auth/redirect";

function shouldUseSecureCookie(requestHeaders: Headers): boolean {
  const forwardedProto = requestHeaders
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  if (forwardedProto === "https") return true;

  if (process.env.VERCEL === "1") return true;

  const configuredUrl =
    process.env.SITE_URL?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configuredUrl?.startsWith("https://")) return true;

  if (process.env.NODE_ENV === "production") {
    return parseLoopbackOrigin(requestHeaders.get("host")) === null;
  }

  return false;
}

/**
 * Persists the user's selected UI locale in a preference cookie.
 * Kept readable by client scripts (`httpOnly: false`) so `<head>` init can
 * sync `<html lang>` before first paint under Cache Components.
 */
export async function setLocale(
  nextLocale: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isLocale(nextLocale)) {
    return { ok: false, error: "Unsupported locale" };
  }

  const [cookieStore, requestHeaders] = await Promise.all([
    cookies(),
    headers(),
  ]);

  cookieStore.set(LOCALE_COOKIE_NAME, nextLocale, {
    path: "/",
    maxAge: LOCALE_COOKIE_MAX_AGE_SECONDS,
    sameSite: "lax",
    httpOnly: false,
    secure: shouldUseSecureCookie(requestHeaders),
  });

  return { ok: true };
}
