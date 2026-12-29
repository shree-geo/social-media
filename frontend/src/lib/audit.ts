export type AuditItem = {
  id: string;
  created_at: string;
  action: string;
  actor_type: "user" | "platform_user" | "system";
  actor_id: string | null;
  actor_name: string;
  resource_type: string | null;
  resource_id: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
};

/** The recorded action as plain words when no message exists for it yet: "Order created". */
export const prettyAction = (action: string) => action.charAt(0) + action.slice(1).toLowerCase().replace(/_/g, " ");

/** The filter list: what an owner is likely to look for, grouped by topic. */
/** `group` is the number of the group name in the `Audit.group` messages. */
export const ACTION_FILTERS: { group: number; actions: string[] }[] = [
  { group: 0, actions: ["LOGIN", "LOGIN_FAILED", "PASSWORD_CHANGED", "PASSWORD_RESET", "MFA_ENABLED", "MFA_DISABLED", "MFA_RESET", "REFRESH_TOKEN_REUSE"] },
  { group: 1, actions: ["MEMBERSHIP_CREATED", "MEMBERSHIP_UPDATED", "MEMBERSHIP_DISABLED", "MEMBERSHIP_ENABLED", "LOGIN_RESET"] },
  { group: 2, actions: ["CHANNEL_CONNECTED", "CHANNEL_DISCONNECTED", "CHANNEL_HEALTH_CHANGED"] },
  { group: 3, actions: ["FOLLOWUP_SENT", "FOLLOWUP_DISMISSED", "FOLLOWUP_SNOOZED", "CUSTOMER_CREATED", "CUSTOMER_UPDATED", "CUSTOMER_MERGED", "CUSTOMER_ERASED", "CONVERSATION_ASSIGNED"] },
  { group: 4, actions: ["ORDER_CREATED", "ORDER_UPDATED", "ORDER_STATUS_CHANGED", "INVOICE_ISSUED", "INVOICE_CANCELLED"] },
  { group: 5, actions: ["DELIVERY_CREATED", "DELIVERY_STATUS_CHANGED", "PAYMENT_RECORDED", "PAYMENT_VOIDED"] },
  { group: 6, actions: ["PRODUCT_CREATED", "PRODUCT_UPDATED", "STOCK_ADJUSTED"] },
  { group: 7, actions: ["SETTINGS_CHANGED", "BUSINESS_DETAILS_CHANGED", "SUBSCRIPTION_UPDATED", "SUBSCRIPTION_STATUS_CHANGED"] },
];

/** Who or what the entry is about, when the record carries a name (e.g. the staff member whose access changed). */
export function subjectOf(item: Pick<AuditItem, "before" | "after">): string | null {
  for (const key of ["full_name", "display_name", "name"]) {
    const value = item.after?.[key] ?? item.before?.[key];
    if (typeof value === "string" && value) return value;
  }
  return null;
}

/** The few fixed words used in the change lines; the screen supplies them in its language. */
export type AuditWords = {
  none: string;
  yes: string;
  no: string;
  was: (value: string) => string;
  /** The field's name in the screen language, or null to fall back to the code made readable. */
  field: (key: string) => string | null;
};

export const EN_AUDIT_WORDS: AuditWords = { none: "none", yes: "yes", no: "no", was: (v) => `was ${v}`, field: () => null };

const keyLabel = (key: string, words: AuditWords) => {
  const known = words.field(key);
  if (known) return known;
  const text = key.replace(/_/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

function show(value: unknown, words: AuditWords): string {
  if (value === null || value === undefined || value === "") return words.none;
  if (typeof value === "boolean") return value ? words.yes : words.no;
  if (Array.isArray(value)) return value.map((v) => show(v, words)).join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  const text = String(value);
  // Codes like "action_needed" or "MANAGER" read as plain words: "action needed", "Manager".
  if (/^[a-z]+(_[a-z]+)+$/.test(text)) return text.replace(/_/g, " ");
  if (/^[A-Z]+(_[A-Z]+)*$/.test(text)) return text.charAt(0) + text.slice(1).toLowerCase().replace(/_/g, " ");
  return text;
}

/** "Role: Sales → Manager" style lines for the details shown under an entry. */
export function detailLines(item: Pick<AuditItem, "before" | "after">, words: AuditWords = EN_AUDIT_WORDS): string[] {
  const before = item.before ?? {};
  const after = item.after ?? {};
  const subject = subjectOf(item);
  const lines: string[] = [];
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (key === "id" || key.endsWith("_id")) continue; // internal ids mean nothing to a business owner
    const was = before[key];
    const now = after[key];
    if (JSON.stringify(was) === JSON.stringify(now)) continue;
    if (subject && key in after && !(key in before) && now === subject) continue; // already shown as the subject
    if (key in before && key in after) lines.push(`${keyLabel(key, words)}: ${show(was, words)} → ${show(now, words)}`);
    else if (key in after) lines.push(`${keyLabel(key, words)}: ${show(now, words)}`);
    else lines.push(`${keyLabel(key, words)}: ${words.was(show(was, words))}`);
  }
  return lines;
}
