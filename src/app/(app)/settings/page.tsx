import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { signOut } from "@/actions/auth";
import { LanguageToggle } from "@/components/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { requireAuthenticatedSession } from "@/lib/auth/server";

export default async function SettingsPage() {
  const [t, tCommon] = await Promise.all([
    getTranslations("settings"),
    getTranslations("common"),
  ]);

  return (
    <>
      <section>
        <h2 className="mb-2 text-lg font-semibold">{t("title")}</h2>
        <div className="divide-y divide-border rounded-xl border border-border bg-surface shadow-sm">
          <div className="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="shrink-0">
              <h3 className="text-sm font-medium text-foreground">
                {t("account.title")}
              </h3>
              <p className="text-xs text-muted">{t("account.description")}</p>
            </div>
            <Suspense
              fallback={
                <p className="text-sm text-muted">{tCommon("loading")}</p>
              }
            >
              <UserEmail />
            </Suspense>
          </div>

          <div className="flex items-center justify-between gap-4 p-4">
            <div className="min-w-0">
              <h3 className="text-sm font-medium text-foreground">
                {t("appearance.title")}
              </h3>
              <p className="text-xs text-muted">
                {t("appearance.description")}
              </p>
            </div>
            <ThemeToggle />
          </div>

          <div className="flex items-center justify-between gap-4 p-4">
            <div className="min-w-0">
              <h3 className="text-sm font-medium text-foreground">
                {t("language.title")}
              </h3>
              <p className="text-xs text-muted">{t("language.description")}</p>
            </div>
            <LanguageToggle />
          </div>
        </div>
      </section>

      <form action={signOut} className="flex justify-center">
        <button
          type="submit"
          className="cursor-pointer rounded-lg bg-accent px-6 py-2.5 text-sm font-medium text-accent-foreground shadow-sm transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
        >
          {t("signOut")}
        </button>
      </form>
    </>
  );
}

async function UserEmail() {
  await connection();
  const [{ claims }, t] = await Promise.all([
    requireAuthenticatedSession(),
    getTranslations("settings.account"),
  ]);
  const email =
    typeof claims.email === "string" && claims.email.trim()
      ? claims.email
      : null;

  return (
    <p className="min-w-0 truncate text-sm font-medium text-foreground sm:text-right">
      {email ?? t("notAvailable")}
    </p>
  );
}
