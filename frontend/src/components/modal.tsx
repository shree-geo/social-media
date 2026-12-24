"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState, type ReactNode } from "react";

import { cx } from "@/lib/cx";


const SIZE = { sm: "sm:max-w-md", md: "sm:max-w-xl", lg: "sm:max-w-2xl" } as const;

/**
 * The one dialog for the whole app: a bottom sheet on phones, a centered panel from `sm` up.
 * Built on Radix Dialog, so Escape closes it, focus stays inside while it is open and returns
 * to the control that opened it, the page behind cannot scroll, and the title names the dialog
 * for screen readers.
 *
 * Mount it only while it is wanted (`{open && <Modal ...>}`); `onClose` runs for Escape and the
 * close button. Clicking outside does not close it, so a half-filled form is never lost by a
 * stray click. Put forms inside as children.
 */
export function Modal({
  title,
  onClose,
  children,
  size = "sm",
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  size?: keyof typeof SIZE;
}) {
  const content = useRef<HTMLDivElement>(null);
  // Radix only returns focus to a Dialog.Trigger. Dialogs here are opened from state, so remember
  // what had focus when this one mounted and give it back on close.
  const t = useTranslations("States");
  const [opener] = useState<HTMLElement | null>(() =>
    typeof document !== "undefined" && document.activeElement instanceof HTMLElement ? document.activeElement : null,
  );
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-modal bg-scrim" />
        <Dialog.Content
          ref={content}
          aria-describedby={undefined}
          onInteractOutside={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            opener?.focus();
          }}
          onOpenAutoFocus={(event) => {
            // Start in the first field, not on the close button.
            const field = content.current?.querySelector<HTMLElement>("input:not([type=hidden]), textarea, select");
            if (field) {
              event.preventDefault();
              field.focus();
            }
          }}
          className={cx(
            "fixed inset-x-0 bottom-0 z-modal max-h-[92dvh] w-full overflow-y-auto rounded-t-panel bg-surface p-5 shadow-xl focus:outline-none",
            "sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-panel",
            SIZE[size],
          )}
        >
          <div className="mb-4 flex items-start justify-between gap-3">
            <Dialog.Title className="text-lg font-semibold text-ink">{title}</Dialog.Title>
            <Dialog.Close className="grid size-10 shrink-0 place-items-center rounded-control text-ink-muted hover:bg-sunken hover:text-ink" aria-label={t("close")}>
              <X className="size-4" aria-hidden />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
