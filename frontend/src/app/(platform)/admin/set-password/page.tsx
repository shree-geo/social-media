import { AuthScreen } from "@/components/auth-screen";
import { LinkPasswordForm } from "@/components/password-forms";

export const metadata = { title: "Choose your password · Admin" };

export default async function Page({ searchParams }: PageProps<"/admin/set-password">) {
  const { token } = await searchParams;
  return (
    <AuthScreen audience="admin">
      <LinkPasswordForm realm="platform" mode="set" token={typeof token === "string" ? token : ""} />
    </AuthScreen>
  );
}
