import { useSyncExternalStore } from "react";

import { type StageTone } from "@/components/atoms/pill";


export type LeadStage = "NEW" | "CONTACTED" | "INTERESTED" | "NEGOTIATING" | "WON" | "LOST";

export const OPEN_STAGES: LeadStage[] = ["NEW", "CONTACTED", "INTERESTED", "NEGOTIATING"];
export const ALL_STAGES: LeadStage[] = [...OPEN_STAGES, "WON", "LOST"];

export const STAGE_LABEL: Record<string, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  INTERESTED: "Interested",
  NEGOTIATING: "Negotiating",
  WON: "Won",
  LOST: "Lost",
};

export const STAGE_TONE: Record<string, StageTone> = {
  NEW: "new",
  CONTACTED: "confirmed",
  INTERESTED: "ready",
  NEGOTIATING: "out",
  WON: "done",
  LOST: "bad",
};

export type Person = { id: string; full_name: string };

export type LeadSummary = {
  id: string;
  lead_number: string;
  stage: LeadStage;
  customer: { id: string; display_name: string };
  conversation_id: string | null;
  source_channel: string;
  lead_source: string | null;
  assigned_to: Person | null;
  expected_value: string;
  currency: string;
  item_summary: string;
  next_followup_at: string | null;
  followup_note: string | null;
  lost_reason: string | null;
  won_order: { id: string; order_number: string | null } | null;
  created_at: string;
  last_activity_at: string;
  version: number;
};

export type LeadItem = { id: string; variant_id: string | null; description: string; quantity: string; unit_price: string };

export type LeadActivity = {
  id: string;
  event: "created" | "stage_changed" | "assigned" | "note" | "followup_set" | "items_changed" | "converted" | "lost" | "reopened";
  from_value: string | null;
  to_value: string | null;
  body: string | null;
  actor: Person | null;
  created_at: string;
};

export type Lead = LeadSummary & {
  items: LeadItem[];
  activities: LeadActivity[];
  lost_note: string | null;
  closed_at: string | null;
  created_by: Person | null;
};

export type LeadPage = { items: LeadSummary[]; next_cursor: string | null };
export type StaffMember = { user_id: string; full_name: string; roles: string[] };

export type OpenLeadRef = {
  id: string;
  lead_number: string;
  stage: LeadStage;
  assigned_to_user_id: string | null;
  next_followup_at: string | null;
};

export function isOpen(stage: string): boolean {
  return (OPEN_STAGES as string[]).includes(stage);
}

/** Quick follow-up choices, as ISO strings computed from "now" in the browser's timezone. */
export type FollowupPreset = "evening" | "tomorrow" | "in3days" | "nextWeek";

export function followupPresets(now = new Date()): { key: FollowupPreset; value: string }[] {
  const at = (days: number, hour: number) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour, 0, 0);
    return d.toISOString();
  };
  const presets: { key: FollowupPreset; value: string }[] = [];
  if (now.getHours() < 17) presets.push({ key: "evening", value: at(0, 18) });
  presets.push({ key: "tomorrow", value: at(1, 10) });
  presets.push({ key: "in3days", value: at(3, 10) });
  presets.push({ key: "nextWeek", value: at(7, 10) });
  return presets;
}

/** ISO → value for <input type="datetime-local"> in the browser's timezone. */
export function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(value: string): string | null {
  return value ? new Date(value).toISOString() : null;
}

const noop = () => () => undefined;

/**
 * False during server rendering and hydration, true afterwards. Pages inside a Suspense
 * boundary hydrate after the account has loaded, so permission-dependent controls wait for this
 * to keep the first client render identical to the server's.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}
