import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { SignInForm } from "@/components/auth/sign-in-form";

const STATUS_NOTICE_KEYS = {
  "password-updated": "passwordUpdated",
  "email-confirmed": "emailConfirmed",
} as const;

const ERROR_NOTICE_KEYS = {
  "invalid-link": "invalidLink",
} as const;

export default async function SignInPage({
  searchParams,
}: PageProps<"/sign-in">) {
  const t = await getTranslations("auth.signIn");

  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">{t("title")}</h1>
      <SignInForm
        initialNotice={
          <Suspense fallback={null}>
            <SignInNotice searchParams={searchParams} />
          </Suspense>
        }
      />
    </>
  );
}

async function SignInNotice({
  searchParams,
}: Pick<PageProps<"/sign-in">, "searchParams">) {
  const [params, t] = await Promise.all([
    searchParams,
    getTranslations("auth.signIn.notices"),
  ]);
  const status = typeof params.status === "string" ? params.status : "";
  const error = typeof params.error === "string" ? params.error : "";

  if (Object.hasOwn(STATUS_NOTICE_KEYS, status)) {
    const key = STATUS_NOTICE_KEYS[status as keyof typeof STATUS_NOTICE_KEYS];
    return (
      <p role="status" className="text-sm text-secondary-text">
        {t(key)}
      </p>
    );
  }

  if (Object.hasOwn(ERROR_NOTICE_KEYS, error)) {
    const key = ERROR_NOTICE_KEYS[error as keyof typeof ERROR_NOTICE_KEYS];
    return (
      <p role="alert" className="text-sm text-accent-text">
        {t(key)}
      </p>
    );
  }

  return null;
}
