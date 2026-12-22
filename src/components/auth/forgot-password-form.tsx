"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { requestPasswordReset } from "@/actions/auth";

export function ForgotPasswordForm() {
  const t = useTranslations("auth.forgotPassword");
  const tFields = useTranslations("auth.fields");
  const [state, action, pending] = useActionState(
    requestPasswordReset,
    undefined,
  );

  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm">
        {tFields("email")}
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          className="rounded-lg border border-border bg-background px-3 py-3 text-base text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
      </label>

      {state?.error && (
        <p role="alert" className="text-sm text-accent-text">
          {state.error}
        </p>
      )}
      {state?.message && (
        <p role="status" className="text-sm text-secondary-text">
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="cursor-pointer rounded-lg bg-primary px-4 py-3 text-base font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
      >
        {pending ? t("submitting") : t("submit")}
      </button>

      <p className="text-center text-sm text-muted">
        {t("rememberPassword")}{" "}
        <Link
          href="/sign-in"
          className="text-primary-text underline hover:opacity-80"
        >
          {t("signInLink")}
        </Link>
      </p>
    </form>
  );
}
