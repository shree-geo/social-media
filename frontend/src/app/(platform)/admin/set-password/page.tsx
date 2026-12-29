import { Suspense } from "react";

import { LinkPasswordForm } from "@/components/password-forms";
import { AuthPage } from "@/components/templates/auth-page";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("choose_your_password_admin");

async function Content({ searchParams }: { searchParams: PageProps<"/admin/set-password">["searchParams"] }) {
  const { token } = await searchParams;
  return (
    <AuthPage audience="admin">
      <LinkPasswordForm realm="platform" mode="set" token={typeof token === "string" ? token : ""} />
    </AuthPage>
  );
}

export default function Page({ searchParams }: PageProps<"/admin/set-password">) {
  return (
    <Suspense>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
