import { getTranslations } from "next-intl/server";

import { LoginForm } from "@/components/password-forms";
import { AuthPage } from "@/components/templates/auth-page";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("log_in");

export default async function LoginPage() {
  const t = await getTranslations("Auth");
  return (
    <AuthPage side={{ title: t("loginSideTitle"), text: t("loginSideText") }} sideCode={{ title: t("codeSideTitle"), text: t("codeSideText") }}>
      <LoginForm realm="tenant" />
    </AuthPage>
  );
}
