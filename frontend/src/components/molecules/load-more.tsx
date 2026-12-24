import { useTranslations } from "next-intl";

import { Button } from "@/components/atoms/button";
import { cx } from "@/lib/cx";

/** "Show more" row under a paged list. */
export function LoadMore({ onClick, loading, className, children }: { onClick: () => void; loading?: boolean; className?: string; children?: string }) {
  const t = useTranslations("States");
  return (
    <Button variant="quiet" size="sm" onClick={onClick} loading={loading} className={cx("w-full", className)}>
      {children ?? t("showMore")}
    </Button>
  );
}
