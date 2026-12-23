import { AuthScreen } from "@/components/auth-screen";
import { VerifyEmailCard } from "@/components/password-forms";

export const metadata = { title: "Confirm your email" };

export default async function VerifyEmailPage({ searchParams }: PageProps<"/verify-email">) {
  const { token } = await searchParams;
  return (
    <AuthScreen>
      <VerifyEmailCard token={typeof token === "string" ? token : ""} />
    </AuthScreen>
  );
}
