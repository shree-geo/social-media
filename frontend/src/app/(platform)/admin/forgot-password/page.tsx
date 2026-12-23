import { AuthScreen } from "@/components/auth-screen";
import { ForgotPasswordForm } from "@/components/password-forms";

export const metadata = { title: "Forgot password · Admin" };

export default function AdminForgotPasswordPage() {
  return (
    <AuthScreen audience="admin">
      <ForgotPasswordForm realm="platform" />
    </AuthScreen>
  );
}
