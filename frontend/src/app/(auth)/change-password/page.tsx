import { getTranslations } from "next-intl/server";

import { ChangePasswordScreen } from "@/components/password-forms";
import { AuthPage } from "@/components/templates/auth-page";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("change_password");

export default async function ChangePasswordPage() {
  const t = await getTranslations("Auth");
  return (
    <AuthPage side={{ title: t("setSideTitle"), text: t("setSideText") }}>
      <ChangePasswordScreen realm="tenant" />
    </AuthPage>
  );
}
