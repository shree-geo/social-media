import { AuthScreen } from "@/components/auth-screen";
import { LinkPasswordForm } from "@/components/password-forms";

export const metadata = { title: "Reset your password · Admin" };

export default async function Page({ searchParams }: PageProps<"/admin/reset-password">) {
  const { token } = await searchParams;
  return (
    <AuthScreen audience="admin">
      <LinkPasswordForm realm="platform" mode="reset" token={typeof token === "string" ? token : ""} />
    </AuthScreen>
  );
}
