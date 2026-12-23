import { AuthScreen } from "@/components/auth-screen";
import { ChangePasswordScreen } from "@/components/password-forms";

export const metadata = { title: "Change password" };

export default function ChangePasswordPage() {
  return (
    <AuthScreen>
      <ChangePasswordScreen realm="tenant" />
    </AuthScreen>
  );
}
