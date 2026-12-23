export type FollowupKind = "lead_silent" | "payment_overdue" | "delivery_late";

export type Followup = {
  id: string;
  kind: FollowupKind;
  subject_id: string;
  subject_number: string;
  conversation_id: string;
  customer_id: string;
  customer_name: string;
  assigned_to_user_id: string | null;
  body: string;
  language: "en" | "ne";
  status: string;
  snoozed_until: string | null;
  created_at: string;
  /** "template": the 24-hour reply window has closed, so an approved template is needed (send from the chat). */
  reply_mode: "open" | "template";
};

export const KIND_LABEL: Record<FollowupKind, string> = {
  lead_silent: "No reply to a lead",
  payment_overdue: "Payment overdue",
  delivery_late: "Delivery late",
};

export const KIND_HINT: Record<FollowupKind, string> = {
  lead_silent: "The customer hasn't written back about this lead.",
  payment_overdue: "This order still has money due.",
  delivery_late: "This delivery is past its planned date.",
};

export function subjectHref(item: Pick<Followup, "kind" | "subject_id">): string {
  return item.kind === "lead_silent" ? `/leads/${item.subject_id}` : `/orders/${item.subject_id}`;
}
