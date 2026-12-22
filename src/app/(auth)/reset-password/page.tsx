import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { getAuthSession } from "@/lib/auth/server";

export default async function ResetPasswordPage() {
  const [t, tCommon] = await Promise.all([
    getTranslations("auth.resetPassword"),
    getTranslations("common"),
  ]);

  return (
    <>
      <h1 className="mb-2 text-2xl font-bold">{t("title")}</h1>
      <p className="mb-6 text-sm text-muted">{t("description")}</p>
      <Suspense
        fallback={<p className="text-sm text-muted">{tCommon("loading")}</p>}
      >
        <ResetPasswordGuard />
      </Suspense>
    </>
  );
}

async function ResetPasswordGuard() {
  await connection();
  const session = await getAuthSession();
  if (session.kind === "none") redirect("/sign-in");
  if (session.kind === "authenticated") redirect("/dashboard");

  return <ResetPasswordForm />;
}
