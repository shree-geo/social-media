import { Suspense } from "react";

import { AuthScreen } from "@/components/auth-screen";
import { LinkPasswordForm } from "@/components/password-forms";

export const metadata = { title: "Reset your password · Admin" };

async function Content({ searchParams }: { searchParams: PageProps<"/admin/reset-password">["searchParams"] }) {
  const { token } = await searchParams;
  return (
    <AuthScreen audience="admin">
      <LinkPasswordForm realm="platform" mode="reset" token={typeof token === "string" ? token : ""} />
    </AuthScreen>
  );
}

export default function Page({ searchParams }: PageProps<"/admin/reset-password">) {
  return (
    <Suspense>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
