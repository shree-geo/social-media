"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Spinner } from "@/components/atoms/spinner";
import { Modal } from "@/components/modal";
import { Alert } from "@/components/molecules/alert";
import { useToast } from "@/components/toast";
import { useAdminText } from "@/hooks/use-admin-text";
import { REQUESTS_KEY } from "@/hooks/use-waiting-requests";
import { api } from "@/lib/api";

type Path = "contact-requests" | "deletion-requests";

/**
 * Loads one request and shows it. Each load goes to the audit log as "opened", so it is asked for once each time
 * the dialog opens and never again behind it, and nothing personal stays in memory after it closes.
 */
export function RequestDialog<Detail>({ path, id, title, onClose, children }: {
  path: Path;
  id: string;
  title: string;
  onClose: () => void;
  children: (detail: Detail) => ReactNode;
}) {
  const { errorText } = useAdminText();
  const detail = useQuery({
    queryKey: ["platform-request", path, id],
    staleTime: Infinity,
    gcTime: 0,
    refetchOnReconnect: false,
    queryFn: () => api<Detail>("platform", "GET", `/api/v1/platform/${path}/${id}`),
  });
  return (
    <Modal title={title} onClose={onClose} size="md">
      {detail.isPending && <Spinner />}
      {detail.isError && <Alert>{errorText(detail.error)}</Alert>}
      {detail.data !== undefined && children(detail.data)}
    </Modal>
  );
}

/** Saves the status and the note, refreshes the lists and the counts, then closes. */
export function useSaveRequest(path: Path, id: string, onClose: () => void) {
  const t = useTranslations("AdminForms");
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (change: { status: string; staff_note: string }) => api("platform", "PATCH", `/api/v1/platform/${path}/${id}`, change),
    onSuccess: () => {
      onClose();
      toast({ title: t("rq_saved") });
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: [REQUESTS_KEY] }),
  });
}
