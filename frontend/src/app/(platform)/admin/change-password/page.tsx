import { ChangePasswordScreen } from "@/components/password-forms";
import { AuthPage } from "@/components/templates/auth-page";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("change_password");

export default function AdminChangePasswordPage() {
  return (
    <AuthPage audience="admin">
      <ChangePasswordScreen realm="platform" />
    </AuthPage>
  );
}
