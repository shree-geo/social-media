import { Suspense } from "react";

import { AuthScreen } from "@/components/auth-screen";
import { LinkPasswordForm } from "@/components/password-forms";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("choose_your_password_admin");

async function Content({ searchParams }: { searchParams: PageProps<"/admin/set-password">["searchParams"] }) {
  const { token } = await searchParams;
  return (
    <AuthScreen audience="admin">
      <LinkPasswordForm realm="platform" mode="set" token={typeof token === "string" ? token : ""} />
    </AuthScreen>
  );
}

export default function Page({ searchParams }: PageProps<"/admin/set-password">) {
  return (
    <Suspense>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
