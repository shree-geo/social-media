import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";

export function Spinner({ label }: { label?: string }) {
  const t = useTranslations("States");
  return (
    <div className="flex items-center gap-2 p-6 text-ink-muted" role="status">
      <Loader2 className="size-5 animate-spin" aria-hidden />
      <span>{label ?? t("loading")}…</span>
    </div>
  );
}
