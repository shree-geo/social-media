"use client";

import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";

import { Button } from "@/components/atoms/button";
import { Modal } from "@/components/modal";

export function ReasonDialog({ title, confirmLabel, onSubmit, onClose, busy }: {
  title: string;
  confirmLabel: string;
  onSubmit: (reason: string) => void;
  onClose: () => void;
  busy: boolean;
}) {
  const t = useTranslations("Orders");
  const [reason, setReason] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    if (reason.trim().length >= 3) onSubmit(reason.trim());
  }
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit}>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">{t("reason")}</span>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="min-h-24 w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-base text-ink focus:border-primary focus:ring-2 focus:ring-primary/25 focus:outline-none"
            placeholder={t("reasonPlaceholder")}
          />
        </label>
        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("keepIt")}
          </Button>
          <Button type="submit" variant="danger" loading={busy} disabled={reason.trim().length < 3}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
