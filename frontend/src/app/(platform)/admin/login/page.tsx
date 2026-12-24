import { getTranslations } from "next-intl/server";

import { AuthScreen } from "@/components/auth-screen";
import { LoginForm } from "@/components/password-forms";

export const metadata = { title: "Admin login" };

export default async function AdminLoginPage() {
  const t = await getTranslations("Auth");
  return (
    <AuthScreen audience="admin">
      <LoginForm realm="platform" title={t("adminLoginTitle")} intro={t("adminLoginIntro")} />
    </AuthScreen>
  );
}
