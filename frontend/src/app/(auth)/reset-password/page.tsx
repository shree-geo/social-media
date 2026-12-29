import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { LinkPasswordForm } from "@/components/password-forms";
import { AuthPage } from "@/components/templates/auth-page";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("reset_your_password");

async function Content({ searchParams }: { searchParams: PageProps<"/reset-password">["searchParams"] }) {
  const [{ token }, t] = await Promise.all([searchParams, getTranslations("Auth")]);
  return (
    <AuthPage side={{ title: t("forgotSideTitle"), text: t("forgotSideText") }}>
      <LinkPasswordForm realm="tenant" mode="reset" token={typeof token === "string" ? token : ""} />
    </AuthPage>
  );
}

export default function Page({ searchParams }: PageProps<"/reset-password">) {
  return (
    <Suspense>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
