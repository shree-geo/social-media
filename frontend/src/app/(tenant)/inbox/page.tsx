import { MessagesSquare } from "lucide-react";
import { useTranslations } from "next-intl";

import { EmptyState } from "@/components/molecules/empty-state";


export default function InboxHome() {
  const t = useTranslations("Inbox");
  return (
    <section className="hidden flex-1 items-center justify-center md:flex">
      <EmptyState icon={MessagesSquare} title={t("chooseChat")}>
        {t("chooseChatBody")}
      </EmptyState>
    </section>
  );
}
