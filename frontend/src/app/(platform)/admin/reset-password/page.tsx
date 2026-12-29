import { Suspense } from "react";

import { LinkPasswordForm } from "@/components/password-forms";
import { AuthPage } from "@/components/templates/auth-page";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("reset_your_password_admin");

async function Content({ searchParams }: { searchParams: PageProps<"/admin/reset-password">["searchParams"] }) {
  const { token } = await searchParams;
  return (
    <AuthPage audience="admin">
      <LinkPasswordForm realm="platform" mode="reset" token={typeof token === "string" ? token : ""} />
    </AuthPage>
  );
}

export default function Page({ searchParams }: PageProps<"/admin/reset-password">) {
  return (
    <Suspense>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
