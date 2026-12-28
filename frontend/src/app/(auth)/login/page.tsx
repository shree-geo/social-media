import { getTranslations } from "next-intl/server";

import { AuthScreen } from "@/components/auth-screen";
import { LoginForm } from "@/components/password-forms";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("log_in");

export default async function LoginPage() {
  const t = await getTranslations("Auth");
  return (
    <AuthScreen>
      <LoginForm realm="tenant" title={t("loginTitle")} intro={t("loginIntro")} />
    </AuthScreen>
  );
}
