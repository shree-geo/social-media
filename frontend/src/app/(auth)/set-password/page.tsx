import { Suspense } from "react";

import { AuthScreen } from "@/components/auth-screen";
import { LinkPasswordForm } from "@/components/password-forms";

export const metadata = { title: "Choose your password" };

async function Content({ searchParams }: { searchParams: PageProps<"/set-password">["searchParams"] }) {
  const { token } = await searchParams;
  return (
    <AuthScreen>
      <LinkPasswordForm realm="tenant" mode="set" token={typeof token === "string" ? token : ""} />
    </AuthScreen>
  );
}

export default function Page({ searchParams }: PageProps<"/set-password">) {
  return (
    <Suspense>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
