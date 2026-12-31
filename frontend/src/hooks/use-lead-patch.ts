"use client";

import { useMutation } from "@tanstack/react-query";

import { useLeadRefresh } from "@/components/lead-actions";
import { api } from "@/lib/api";
import { type Lead } from "@/lib/leads";

export function usePatch(lead: Lead) {
  const refresh = useLeadRefresh();
  return useMutation({
    // Only product edits check the version: two people editing the list at once would overwrite each other.
    mutationFn: (body: Record<string, unknown>) =>
      api<Lead>("tenant", "PATCH", `/api/v1/leads/${lead.id}`, "items" in body ? { ...body, version: lead.version } : body),
    onSettled: () => refresh(lead),
  });
}
