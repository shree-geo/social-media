import { AuthScreen } from "@/components/auth-screen";
import { LinkPasswordForm } from "@/components/password-forms";

export const metadata = { title: "Reset your password" };

export default async function Page({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;
  return (
    <AuthScreen>
      <LinkPasswordForm realm="tenant" mode="reset" token={typeof token === "string" ? token : ""} />
    </AuthScreen>
  );
}
