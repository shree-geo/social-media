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

/** What each recorded action means, in words a shop owner would use. */
const ACTION_LABEL: Record<string, string> = {
  USER_CREATED: "Added a login",
  MEMBERSHIP_CREATED: "Added a staff member",
  MEMBERSHIP_UPDATED: "Changed a staff member",
  MEMBERSHIP_DISABLED: "Turned off a staff member's access",
  MEMBERSHIP_ENABLED: "Turned a staff member's access back on",
  LOGIN_RESET: "Reset a login",
  LOGIN: "Logged in",
  LOGIN_FAILED: "Failed login attempt",
  PASSWORD_CHANGED: "Set or changed a password",
  PASSWORD_RESET: "Reset a password with an emailed link",
  PASSWORD_RESET_REQUESTED: "Asked for a password reset email",
  EMAIL_VERIFIED: "Confirmed an email address",
  MFA_ENABLED: "Turned on two-step login",
  MFA_DISABLED: "Turned off two-step login",
  MFA_RESET: "Two-step login was reset",
  MFA_RECOVERY_USED: "Logged in with a recovery code",
  MFA_RECOVERY_CODES_RENEWED: "Made new recovery codes",
  EMAIL_RETRIED: "Sent an email again",
  REFRESH_TOKEN_REUSE: "A login was used twice, so it was signed out",
  CHANNEL_CONNECTED: "Connected a channel",
  CHANNEL_DISCONNECTED: "Disconnected a channel",
  CHANNEL_DEAUTHORIZED: "Channel access was removed by Meta",
  CHANNEL_HEALTH_CHANGED: "A channel's status changed",
  CONVERSATION_ASSIGNED: "Assigned a chat",
  CONVERSATION_CLASSIFIED: "Marked a chat",
  CUSTOMER_CREATED: "Added a customer",
  CUSTOMER_UPDATED: "Changed a customer",
  CUSTOMER_MERGED: "Merged two customers",
  CUSTOMER_UNMERGED: "Undid a customer merge",
  PRODUCT_CREATED: "Added a product",
  PRODUCT_UPDATED: "Changed a product",
  PRODUCT_PHOTO_SET: "Set a product photo",
  PRODUCT_PHOTO_REMOVED: "Removed a product photo",
  STOCK_ADJUSTED: "Adjusted stock",
  ORDER_CREATED: "Created an order",
  ORDER_UPDATED: "Changed an order",
  ORDER_STATUS_CHANGED: "Changed an order's status",
  INVOICE_ISSUED: "Issued an invoice",
  INVOICE_CANCELLED: "Cancelled an invoice",
  DELIVERY_CREATED: "Created a delivery",
  DELIVERY_UPDATED: "Changed a delivery",
  DELIVERY_STATUS_CHANGED: "Changed a delivery's status",
  MESSAGE_RETRIED: "Sent a failed message again",
  PAYMENT_RECORDED: "Recorded a payment",
  PAYMENT_VOIDED: "Cancelled a payment",
  FOLLOWUP_SENT: "Sent a follow-up message",
  FOLLOWUP_DISMISSED: "Dismissed a follow-up",
  FOLLOWUP_SNOOZED: "Snoozed a follow-up",
  SETTINGS_CHANGED: "Changed business settings",
  BUSINESS_DETAILS_CHANGED: "Changed business details",
  SUBSCRIPTION_UPDATED: "Package changed",
  SUBSCRIPTION_STATUS_CHANGED: "Subscription status changed",
  SUBSCRIPTION_RENEWED: "Subscription renewed",
  SUBSCRIPTION_PAYMENT_RECORDED: "Subscription payment recorded",
  TENANT_CREATED: "Business created",
  TENANT_UPDATED: "Business details changed",
  META_DATA_DELETION: "Customer data deleted at Meta's request",
};

export const actionLabel = (action: string) =>
  ACTION_LABEL[action] ?? action.charAt(0) + action.slice(1).toLowerCase().replace(/_/g, " ");

/** The filter list: what an owner is likely to look for, grouped by topic. */
export const ACTION_FILTERS: { group: string; actions: string[] }[] = [
  { group: "Logins and security", actions: ["LOGIN", "LOGIN_FAILED", "PASSWORD_CHANGED", "PASSWORD_RESET", "MFA_ENABLED", "MFA_DISABLED", "MFA_RESET", "REFRESH_TOKEN_REUSE"] },
  { group: "Staff and logins", actions: ["MEMBERSHIP_CREATED", "MEMBERSHIP_UPDATED", "MEMBERSHIP_DISABLED", "MEMBERSHIP_ENABLED", "LOGIN_RESET"] },
  { group: "Channels", actions: ["CHANNEL_CONNECTED", "CHANNEL_DISCONNECTED", "CHANNEL_HEALTH_CHANGED"] },
  { group: "Customers and chats", actions: ["FOLLOWUP_SENT", "FOLLOWUP_DISMISSED", "FOLLOWUP_SNOOZED", "CUSTOMER_CREATED", "CUSTOMER_UPDATED", "CUSTOMER_MERGED", "CONVERSATION_ASSIGNED"] },
  { group: "Orders and invoices", actions: ["ORDER_CREATED", "ORDER_UPDATED", "ORDER_STATUS_CHANGED", "INVOICE_ISSUED", "INVOICE_CANCELLED"] },
  { group: "Delivery and payments", actions: ["DELIVERY_CREATED", "DELIVERY_STATUS_CHANGED", "PAYMENT_RECORDED", "PAYMENT_VOIDED"] },
  { group: "Products and stock", actions: ["PRODUCT_CREATED", "PRODUCT_UPDATED", "STOCK_ADJUSTED"] },
  { group: "Settings and subscription", actions: ["SETTINGS_CHANGED", "BUSINESS_DETAILS_CHANGED", "SUBSCRIPTION_UPDATED", "SUBSCRIPTION_STATUS_CHANGED"] },
];

/** Who or what the entry is about, when the record carries a name (e.g. the staff member whose access changed). */
export function subjectOf(item: Pick<AuditItem, "before" | "after">): string | null {
  for (const key of ["full_name", "display_name", "name"]) {
    const value = item.after?.[key] ?? item.before?.[key];
    if (typeof value === "string" && value) return value;
  }
  return null;
}

const keyLabel = (key: string) => {
  const words = key.replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

function show(value: unknown): string {
  if (value === null || value === undefined || value === "") return "none";
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (Array.isArray(value)) return value.map(show).join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  const text = String(value);
  // Codes like "action_needed" or "MANAGER" read as plain words: "action needed", "Manager".
  if (/^[a-z]+(_[a-z]+)+$/.test(text)) return text.replace(/_/g, " ");
  if (/^[A-Z]+(_[A-Z]+)*$/.test(text)) return text.charAt(0) + text.slice(1).toLowerCase().replace(/_/g, " ");
  return text;
}

/** "Role: Sales → Manager" style lines for the details shown under an entry. */
export function detailLines(item: Pick<AuditItem, "before" | "after">): string[] {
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
    if (key in before && key in after) lines.push(`${keyLabel(key)}: ${show(was)} → ${show(now)}`);
    else if (key in after) lines.push(`${keyLabel(key)}: ${show(now)}`);
    else lines.push(`${keyLabel(key)}: was ${show(was)}`);
  }
  return lines;
}
