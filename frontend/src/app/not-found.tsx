import { SearchX } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ErrorPanel } from "@/components/molecules/error-panel";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("page_not_found");

/** Reads the language cookie, so it sits in its own Suspense and the rest of the page stays static. */
async function Content() {
  const t = await getTranslations("Site");
  return (
    <ErrorPanel
      icon={SearchX}
      title={t("notFound")}
      links={[
        { href: "/dashboard", label: t("goHomeApp") },
        { href: "/login", label: t("loginLink") },
      ]}
    >
      {t("notFoundBody")}
    </ErrorPanel>
  );
}

export default function NotFound() {
  return (
    <main className="min-h-dvh bg-paper">
      <Suspense fallback={null}>
        <Content />
      </Suspense>
    </main>
  );
}
