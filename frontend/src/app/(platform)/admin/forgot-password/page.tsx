import { AuthScreen } from "@/components/auth-screen";
import { ForgotPasswordForm } from "@/components/password-forms";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("forgot_password_admin");

export default function AdminForgotPasswordPage() {
  return (
    <AuthScreen audience="admin">
      <ForgotPasswordForm realm="platform" />
    </AuthScreen>
  );
}
