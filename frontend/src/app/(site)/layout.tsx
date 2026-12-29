import { getTranslations } from "next-intl/server";

import { SkipLink } from "@/components/atoms/skip-link";
import { IntlScope } from "@/components/intl-scope";
import { SiteFooter } from "@/components/organisms/site-footer";
import { SiteHeader } from "@/components/organisms/site-header";

async function Skip() {
  const t = await getTranslations("Common");
  return <SkipLink>{t("skipToContent")}</SkipLink>;
}

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <IntlScope only={["Site", "Common", "States"]}>
      <div className="flex min-h-dvh flex-col bg-site">
        <Skip />
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </div>
    </IntlScope>
  );
}
