import { getTranslations } from "next-intl/server";

import { AuthScreen } from "@/components/auth-screen";
import { LoginForm } from "@/components/password-forms";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("admin_login");

export default async function AdminLoginPage() {
  const t = await getTranslations("Auth");
  return (
    <AuthScreen audience="admin">
      <LoginForm realm="platform" title={t("adminLoginTitle")} intro={t("adminLoginIntro")} />
    </AuthScreen>
  );
}
