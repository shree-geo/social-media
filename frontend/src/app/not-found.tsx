import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { buttonClass } from "@/components/atoms/button";
import { IntlScope } from "@/components/intl-scope";
import { MessagePage } from "@/components/templates/message-page";
import { routes } from "@/config/routes";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("page_not_found");

async function Content() {
  const t = await getTranslations("Site");
  return (
    <MessagePage
      look="missing"
      title={t("notFound")}
      actions={
        <Link href={routes.home} className={buttonClass("primary", "site")}>
          {t("goHome")}
        </Link>
      }
    >
      {t("notFoundBody")}
    </MessagePage>
  );
}

export default function NotFound() {
  return (
    <IntlScope only={["Common"]}>
      <Content />
    </IntlScope>
  );
}
