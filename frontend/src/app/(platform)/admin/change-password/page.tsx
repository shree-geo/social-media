import { AuthScreen } from "@/components/auth-screen";
import { ChangePasswordScreen } from "@/components/password-forms";

export const metadata = { title: "Change password" };

export default function AdminChangePasswordPage() {
  return (
    <AuthScreen audience="admin">
      <ChangePasswordScreen realm="platform" />
    </AuthScreen>
  );
}
