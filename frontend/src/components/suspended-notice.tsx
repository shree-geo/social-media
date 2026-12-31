"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";

import { Button, buttonClass } from "@/components/atoms/button";
import { ReachUs } from "@/components/site-contact";
import { MessagePage } from "@/components/templates/message-page";
import { routes } from "@/config/routes";
import { phoneDigits, useSiteContact } from "@/lib/site-contact";

export type BlockedStatus = "SUSPENDED" | "CANCELLED" | "NONE";

/** The next step: call us. Without a phone number in the admin settings it goes to the contact page. */
function CallButton() {
  const t = useTranslations("Site");
  const { data, isPending } = useSiteContact();
  const phone = data?.support_phone;
  if (isPending) return <span className="h-site-control" aria-hidden />;
  return phone ? (
    <a href={`tel:+${phoneDigits(phone)}`} className={buttonClass("primary", "site")}>
      {t("callPhone", { phone })}
    </a>
  ) : (
    <Link href={routes.contact} className={buttonClass("primary", "site")}>
      {t("talkToUs")}
    </Link>
  );
}

/** Shown instead of the app when the business is paused, cancelled or not active (the server blocks everything else). */
export function SuspendedNotice({ status, onLogout }: { status: BlockedStatus; onLogout: () => void }) {
  const t = useTranslations("Site");
  return (
    <MessagePage
      look="idle"
      title={t(`susp_${status}_title`)}
      actions={
        <>
          <CallButton />
          <Button variant="ghost" size="touch" onClick={onLogout}>
            {t("logOut")}
          </Button>
        </>
      }
    >
      {t(`susp_${status}_body`)}
      {status !== "SUSPENDED" && (
        <>
          {" "}
          {t("suspSafe")} <ReachUs />.
        </>
      )}
    </MessagePage>
  );
}
