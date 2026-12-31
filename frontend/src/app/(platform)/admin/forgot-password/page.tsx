import { ForgotPasswordForm } from "@/components/password-forms";
import { AuthPage } from "@/components/templates/auth-page";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("forgot_password_admin");

export default function AdminForgotPasswordPage() {
  return (
    <AuthPage audience="admin">
      <ForgotPasswordForm realm="platform" />
    </AuthPage>
  );
}
