import { AuthScreen } from "@/components/auth-screen";
import { ChangePasswordScreen } from "@/components/password-forms";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("change_password");

export default function AdminChangePasswordPage() {
  return (
    <AuthScreen audience="admin">
      <ChangePasswordScreen realm="platform" />
    </AuthScreen>
  );
}
