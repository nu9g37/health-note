"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getTrustedAuthOrigin } from "@/lib/auth/origin";
import { signOutSafely, verifyActionSession } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  isAuthValidationErrorKey,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from "@/lib/validations/auth";

export type AuthState = { error?: string; message?: string } | undefined;

type ErrorsTranslator = Awaited<ReturnType<typeof getTranslations<"errors">>>;

function translateAuthValidationError(
  t: ErrorsTranslator,
  message: string,
  fallback:
    | "unableToSignIn"
    | "unableToSignUp"
    | "unableToResetPassword"
    | "unableToUpdatePassword",
): string {
  return isAuthValidationErrorKey(message)
    ? t(`validation.auth.${message}`)
    : t(`auth.${fallback}`);
}

export async function signIn(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const t = await getTranslations("errors");
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return {
      error: translateAuthValidationError(
        t,
        parsed.error.issues[0].message,
        "unableToSignIn",
      ),
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: t("auth.invalidCredentials") };

  redirect("/dashboard");
}

type AuthErrorLike = {
  code?: string;
  status?: number;
  message: string;
};

function logAuthProviderError(action: string, error: AuthErrorLike): void {
  console.error(`[auth] ${action} failed`, {
    code: error.code,
    status: error.status,
    message: error.message,
  });
}

function mapSignUpError(t: ErrorsTranslator, error: AuthErrorLike): AuthState {
  // Mask account-existence and per-email cooldown errors so signUp does not
  // confirm whether an address is already registered or confirmed.
  if (
    error.code === "user_already_exists" ||
    error.code === "email_exists" ||
    error.code === "over_email_send_rate_limit"
  ) {
    if (error.code === "over_email_send_rate_limit") {
      logAuthProviderError("signUp", error);
    }
    return { message: t("auth.signUpConfirmation") };
  }

  logAuthProviderError("signUp", error);

  if (error.code === "weak_password") {
    return { error: t("auth.weakPassword") };
  }
  if (error.code === "email_address_invalid") {
    return { error: t("auth.emailAddressInvalid") };
  }
  if (error.code === "over_request_rate_limit" || error.status === 429) {
    return { error: t("auth.tooManyRequests") };
  }
  if (error.code === "captcha_failed") {
    return { error: t("auth.captchaFailed") };
  }

  return { error: t("auth.unableToSignUp") };
}

async function getAuthCallbackUrl(): Promise<string | undefined> {
  const origin = getTrustedAuthOrigin(await headers());
  return origin ? `${origin}/auth/callback` : undefined;
}

export async function signUp(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const t = await getTranslations("errors");
  const parsed = signUpSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return {
      error: translateAuthValidationError(
        t,
        parsed.error.issues[0].message,
        "unableToSignUp",
      ),
    };
  }

  const emailRedirectTo = await getAuthCallbackUrl();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: emailRedirectTo ? { emailRedirectTo } : undefined,
  });
  if (error) return mapSignUpError(t, error);

  if (data.session) redirect("/dashboard");

  return { message: t("auth.signUpConfirmation") };
}

export async function signOut() {
  const supabase = await createClient();
  await signOutSafely(supabase, "global");
  redirect("/sign-in");
}

export async function cancelPasswordReset() {
  const supabase = await createClient();
  await signOutSafely(supabase, "local");
  redirect("/sign-in");
}

export async function requestPasswordReset(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const t = await getTranslations("errors");
  const rawEmail = formData.get("email");
  const parsed = forgotPasswordSchema.safeParse({
    email: typeof rawEmail === "string" ? rawEmail.trim() : rawEmail,
  });
  if (!parsed.success) {
    return {
      error: translateAuthValidationError(
        t,
        parsed.error.issues[0].message,
        "unableToResetPassword",
      ),
    };
  }

  const redirectTo = await getAuthCallbackUrl();
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    redirectTo ? { redirectTo } : undefined,
  );
  if (error) {
    logAuthProviderError("requestPasswordReset", error);
    // Only surface IP-level rate limits; per-email cooldowns and SMTP/user errors
    // would distinguish existing accounts from unknown emails.
    if (error.code === "over_request_rate_limit") {
      return { error: t("auth.tooManyRequests") };
    }
  }

  return { message: t("auth.passwordResetSent") };
}

function mapUpdatePasswordError(
  t: ErrorsTranslator,
  error: AuthErrorLike,
): AuthState {
  logAuthProviderError("updatePassword", error);

  if (error.code === "weak_password") {
    return { error: t("auth.weakPassword") };
  }
  if (error.code === "same_password") {
    return { error: t("auth.samePassword") };
  }
  if (error.code === "over_request_rate_limit" || error.status === 429) {
    return { error: t("auth.tooManyRequests") };
  }
  if (
    error.code === "session_expired" ||
    error.code === "session_not_found"
  ) {
    return { error: t("auth.resetSessionExpired") };
  }

  return { error: t("auth.unableToUpdatePassword") };
}

export async function updatePassword(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const t = await getTranslations("errors");
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return {
      error: translateAuthValidationError(
        t,
        parsed.error.issues[0].message,
        "unableToUpdatePassword",
      ),
    };
  }

  const session = await verifyActionSession("recovery");
  if (!session.ok) {
    if (session.reason === "forbidden") {
      return { error: t("auth.recoveryRequired") };
    }
    if (session.reason === "unavailable") {
      return { error: t("auth.unableToVerifyResetSession") };
    }
    return { error: t("auth.resetSessionExpired") };
  }

  const { error } = await session.supabase.auth.updateUser({
    password: parsed.data.password,
  });
  if (error) return mapUpdatePasswordError(t, error);

  await signOutSafely(session.supabase, "global");
  redirect("/sign-in?status=password-updated");
}
