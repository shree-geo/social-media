import { AuthScreen } from "@/components/auth-screen";
import { ChangePasswordScreen } from "@/components/password-forms";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("change_password");

export default function ChangePasswordPage() {
  return (
    <AuthScreen>
      <ChangePasswordScreen realm="tenant" />
    </AuthScreen>
  );
}
