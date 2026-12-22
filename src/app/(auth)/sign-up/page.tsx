import { getTranslations } from "next-intl/server";
import { SignUpForm } from "@/components/auth/sign-up-form";

export default async function SignUpPage() {
  const t = await getTranslations("auth.signUp");

  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">{t("title")}</h1>
      <SignUpForm />
    </>
  );
}
