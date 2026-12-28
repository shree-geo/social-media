import { AuthScreen } from "@/components/auth-screen";
import { ForgotPasswordForm } from "@/components/password-forms";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("forgot_password");

export default function ForgotPasswordPage() {
  return (
    <AuthScreen>
      <ForgotPasswordForm realm="tenant" />
    </AuthScreen>
  );
}
