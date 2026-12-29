import { CircleCheck, Phone } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { brand } from "@/config/brand";

/** One step: a small picture made of words (left out for screen readers), and under it what happens. */
function Step({ number, title, text, children }: { number: number; title: string; text: string; children: ReactNode }) {
  return (
    <li>
      <div aria-hidden className="flex min-h-37.5 flex-col justify-center rounded-site-box bg-site-quiet px-6 py-5 site-menu:h-53">
        {children}
      </div>
      <h3 className="mt-3.5 text-site-intro leading-snug font-bold site-menu:mt-5">
        <span className="text-accent-ink">{number}</span> {title}
      </h3>
      <p className="mt-1 max-w-80 text-balance text-ink-muted">{text}</p>
    </li>
  );
}

/** What happens after a shop owner calls or writes to us. */
export async function NextSteps() {
  const t = await getTranslations("Site");
  const bubble = "max-w-[88%] rounded-site-control px-3.5 py-2.5 text-site-small leading-normal";
  return (
    <ol className="mt-6.5 grid gap-8 site-menu:grid-cols-3 site-menu:gap-6 site-wide:mt-10">
      <Step number={1} title={t("next_call")} text={t("next_callText")}>
        <div className="flex items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-accent-ink text-site-quiet">
            <Phone className="size-6" />
          </span>
          <p className="min-w-0 leading-snug">
            <span className="block text-site-small text-ink-muted">{t("next_callFrom")}</span>
            <span className="block text-site-intro font-semibold">{brand.name}</span>
          </p>
        </div>
      </Step>
      <Step number={2} title={t("next_open")} text={t("next_openText")}>
        {["WhatsApp", "Messenger", "Instagram"].map((app) => (
          <p key={app} className="flex min-h-12 items-center justify-between gap-3.5 text-site-small leading-snug font-semibold not-first:border-t not-first:border-line">
            {app}
            <span className="inline-flex items-center gap-1.5 text-accent-ink">
              <CircleCheck className="size-5" />
              {t("next_connected")}
            </span>
          </p>
        ))}
      </Step>
      <Step number={3} title={t("next_answer")} text={t("next_answerText")}>
        <p lang="ne-Latn" className={`self-start bg-site ${bubble}`}>
          {t("ex_msg")}
        </p>
        <p lang="ne-Latn" className={`mt-2.5 self-end bg-accent-ink text-site-quiet ${bubble}`}>
          {t("ex_msgReply")}
        </p>
      </Step>
    </ol>
  );
}
