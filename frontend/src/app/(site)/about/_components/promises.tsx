import { CircleCheck, Lock, MessageSquareText, ReceiptText } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { IconTile } from "@/components/atoms/icon-tile";

const PROMISES = [
  { icon: CircleCheck, key: "decide" },
  { icon: ReceiptText, key: "honest" },
  { icon: Lock, key: "yours" },
  { icon: MessageSquareText, key: "words" },
] as const;

/** Four short promises with an icon: beside the text on a phone, above it from tablet size. */
export async function Promises() {
  const t = await getTranslations("Site");
  return (
    <ul className="mt-6.5 grid gap-6 site-menu:grid-cols-2 site-menu:gap-x-12 site-wide:mt-10 site-wide:grid-cols-4 site-wide:gap-9">
      {PROMISES.map(({ icon, key }) => (
        <li key={key} className="flex gap-5 site-menu:flex-col site-menu:gap-4.5">
          <IconTile icon={icon} />
          <div>
            <h3 className="text-site-intro leading-snug font-bold">{t(`about_${key}_title`)}</h3>
            <p className="mt-1 max-w-105 text-balance text-ink-muted">{t(`about_${key}_text`)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
