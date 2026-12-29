"use client";

import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api";
import type { WaitingRequests } from "@/lib/platform";

/** Every request query starts with this key, so one refresh after a change updates the lists and the counts. */
export const REQUESTS_KEY = "platform-requests";

/** How many website requests still need someone, for the menu and the tabs. */
export function useWaitingRequests(enabled = true) {
  return useQuery({
    queryKey: [REQUESTS_KEY, "waiting"],
    enabled,
    refetchInterval: 60_000,
    queryFn: () => api<WaitingRequests>("platform", "GET", "/api/v1/platform/website-requests/waiting"),
  }).data;
}
