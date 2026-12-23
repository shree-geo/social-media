import { AuthScreen } from "@/components/auth-screen";
import { ForgotPasswordForm } from "@/components/password-forms";

export const metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthScreen>
      <ForgotPasswordForm realm="tenant" />
    </AuthScreen>
  );
}
