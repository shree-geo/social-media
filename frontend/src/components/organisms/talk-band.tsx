import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { buttonClass } from "@/components/atoms/button";
import { WhatsAppButton } from "@/components/organisms/whatsapp-button";
import { routes } from "@/config/routes";

/** The brick band before the footer: the next step for a shop owner. */
export async function TalkBand() {
  const t = await getTranslations("Site");
  return (
    <section className="bg-band text-on-band">
      <div className="mx-auto grid max-w-site-page items-center gap-6 px-site-gutter py-site-section site-wide:grid-cols-[minmax(0,8fr)_minmax(0,7fr)]">
        <div className="max-w-130">
          <h2 className="text-site-section font-semibold text-balance">{t("bandTitle")}</h2>
          <p className="mt-3 text-site-intro leading-normal text-balance text-on-band-soft">{t("bandBody")}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href={routes.contact} className={buttonClass("onBand", "site")}>
            {t("talkToUs")}
          </Link>
          <WhatsAppButton variant="onBandOutline" />
        </div>
      </div>
    </section>
  );
}
