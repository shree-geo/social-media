import { AuthScreen } from "@/components/auth-screen";
import { LinkPasswordForm } from "@/components/password-forms";

export const metadata = { title: "Choose your password" };

export default async function Page({ searchParams }: PageProps<"/set-password">) {
  const { token } = await searchParams;
  return (
    <AuthScreen>
      <LinkPasswordForm realm="tenant" mode="set" token={typeof token === "string" ? token : ""} />
    </AuthScreen>
  );
}
