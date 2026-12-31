"use client";

import { useTranslations } from "next-intl";

import { Button } from "@/components/atoms/button";

/** The two buttons at the end of a form in a dialog: close, and send the form. */
export function DialogActions({ onClose, loading, label, variant = "primary" }: { onClose: () => void; loading: boolean; label: string; variant?: "primary" | "danger" }) {
  const t = useTranslations("States");
  return (
    <div className="mt-2 flex justify-end gap-3">
      <Button type="button" variant="ghost" onClick={onClose}>
        {t("close")}
      </Button>
      <Button type="submit" variant={variant} loading={loading}>
        {label}
      </Button>
    </div>
  );
}
