import { Suspense } from "react";

import { AuthScreen } from "@/components/auth-screen";
import { LinkPasswordForm } from "@/components/password-forms";

export const metadata = { title: "Reset your password" };

async function Content({ searchParams }: { searchParams: PageProps<"/reset-password">["searchParams"] }) {
  const { token } = await searchParams;
  return (
    <AuthScreen>
      <LinkPasswordForm realm="tenant" mode="reset" token={typeof token === "string" ? token : ""} />
    </AuthScreen>
  );
}

export default function Page({ searchParams }: PageProps<"/reset-password">) {
  return (
    <Suspense>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
