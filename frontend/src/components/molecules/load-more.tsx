import { Button } from "@/components/atoms/button";
import { cx } from "@/lib/cx";

/** "Show more" row under a paged list. */
export function LoadMore({ onClick, loading, className, children = "Show more" }: { onClick: () => void; loading?: boolean; className?: string; children?: string }) {
  return (
    <Button variant="quiet" size="sm" onClick={onClick} loading={loading} className={cx("w-full", className)}>
      {children}
    </Button>
  );
}
