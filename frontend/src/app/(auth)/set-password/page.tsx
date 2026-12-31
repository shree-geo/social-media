import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { LinkPasswordForm } from "@/components/password-forms";
import { AuthPage } from "@/components/templates/auth-page";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("choose_your_password");

async function Content({ searchParams }: { searchParams: PageProps<"/set-password">["searchParams"] }) {
  const [{ token }, t] = await Promise.all([searchParams, getTranslations("Auth")]);
  return (
    <AuthPage side={{ title: t("setSideTitle"), text: t("setSideText") }}>
      <LinkPasswordForm realm="tenant" mode="set" token={typeof token === "string" ? token : ""} />
    </AuthPage>
  );
}

export default function Page({ searchParams }: PageProps<"/set-password">) {
  return (
    <Suspense>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
