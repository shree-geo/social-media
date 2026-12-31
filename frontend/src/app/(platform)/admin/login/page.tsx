import { LoginForm } from "@/components/password-forms";
import { AuthPage } from "@/components/templates/auth-page";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("admin_login");

export default function AdminLoginPage() {
  return (
    <AuthPage audience="admin">
      <LoginForm realm="platform" />
    </AuthPage>
  );
}
