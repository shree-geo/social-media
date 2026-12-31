import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { Disclosure } from "@/components/molecules/disclosure";
import { routes } from "@/config/routes";

/** Short answers for a shop owner before they call. To add one: `ask_q7` and `ask_a7` in the text files, and 7 here. */
const NUMBERS = [1, 2, 3, 4, 5, 6] as const;

export async function Questions() {
  const t = await getTranslations("Site");
  return (
    <div className="mx-auto grid max-w-site-page items-start gap-6 px-site-gutter py-site-section site-wide:grid-cols-[37.875rem_minmax(0,1fr)] site-wide:gap-0">
      <div>
        <h2 className="text-site-section font-semibold">{t("ask_title")}</h2>
        <p className="mt-2 text-site-intro leading-normal text-ink-muted site-wide:mt-3">{t("ask_intro")}</p>
        <Link href={routes.contact} className="mt-4 inline-flex min-h-11 items-center font-medium text-accent-ink underline underline-offset-4">
          {t("ask_more")}
        </Link>
      </div>
      <div className="grid gap-1.5">
        {NUMBERS.map((n) => (
          <Disclosure key={n} name="questions" title={t(`ask_q${n}`)} open={n === 1}>
            {t(`ask_a${n}`)}
          </Disclosure>
        ))}
      </div>
    </div>
  );
}
