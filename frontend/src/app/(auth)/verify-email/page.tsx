import { Suspense } from "react";

import { AuthScreen } from "@/components/auth-screen";
import { VerifyEmailCard } from "@/components/password-forms";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("confirm_your_email");

async function Content({ searchParams }: { searchParams: PageProps<"/verify-email">["searchParams"] }) {
  const { token } = await searchParams;
  return (
    <AuthScreen>
      <VerifyEmailCard token={typeof token === "string" ? token : ""} />
    </AuthScreen>
  );
}

export default function VerifyEmailPage({ searchParams }: PageProps<"/verify-email">) {
  return (
    <Suspense>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
