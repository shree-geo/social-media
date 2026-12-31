import { getTranslations } from "next-intl/server";

import { ForgotPasswordForm } from "@/components/password-forms";
import { AuthPage } from "@/components/templates/auth-page";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("forgot_password");

export default async function ForgotPasswordPage() {
  const t = await getTranslations("Auth");
  return (
    <AuthPage side={{ title: t("forgotSideTitle"), text: t("forgotSideText") }}>
      <ForgotPasswordForm realm="tenant" />
    </AuthPage>
  );
}
