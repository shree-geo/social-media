export type Plan = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  is_active: boolean;
  prices: { id: string; billing_cycle: string; amount: string; currency: string; is_active: boolean }[];
  features: { feature_key: string; limit_value: number | null; enabled: boolean }[];
};

/** Billing schedules, in the order they are listed. The words come from `Labels.BillingCycle`. */
export const CYCLES = ["monthly", "quarterly", "half_yearly", "yearly"] as const;

/** Package limits the backend enforces (backend/app/services/entitlements.py). No row or no number = unlimited. Words: `Labels.PlanLimit`. */
export const LIMIT_KEYS = ["max_users", "max_products", "max_monthly_orders", "max_messenger_pages", "max_whatsapp_numbers", "max_instagram_accounts"] as const;

export type TenantListItem = {
  tenant_id: string;
  business_name: string;
  status: string;
  plan_code: string | null;
  subscription_status: string | null;
  expiry_date: string | null;
  days_remaining: number | null;
  created_at: string;
};

export type TenantCreated = {
  tenant_id: string;
  business_name: string;
  receipt_number: string | null;
  subscription: { status: string; start_date: string; expiry_date: string; billing_cycle: string; price_amount: string };
  owner_login: import("./api").LoginDetails;
};

export type SubscriptionDetail = {
  id: string;
  plan_id: string;
  plan_name: string;
  plan_code: string;
  status: string;
  effective_status: string;
  billing_cycle: string;
  price_amount: string;
  discount_amount: string;
  currency: string;
  start_date: string;
  expiry_date: string;
  trial_ends_at: string | null;
  grace_period_days: number;
  days_remaining: number;
};

export type SubscriptionPayment = {
  id: string;
  receipt_number: string;
  amount: string;
  currency: string;
  payment_method: string;
  transaction_reference: string | null;
  paid_at: string;
  period_start: string;
  period_end: string;
  notes: string | null;
  voided_at: string | null;
};

export type SubscriptionEvent = {
  id: string;
  event_type: "created" | "renewed" | "plan_changed" | "status_changed" | "dates_changed";
  from_status: string | null;
  to_status: string | null;
  from_plan_name: string | null;
  to_plan_name: string | null;
  from_expiry_date: string | null;
  to_expiry_date: string | null;
  reason: string | null;
  actor_type: "platform_user" | "system";
  created_at: string;
};

export type TenantDetail = {
  tenant_id: string;
  business_name: string;
  legal_name: string | null;
  email: string | null;
  phone: string | null;
  address: Record<string, string> | null;
  tax_number: string | null;
  vat_registered: boolean;
  timezone: string;
  status: string;
  created_at: string;
  owner: { full_name: string; email: string; phone: string | null } | null;
  subscription: SubscriptionDetail | null;
  payments: SubscriptionPayment[];
  history: SubscriptionEvent[];
};

export const CYCLE_MONTHS: Record<string, number> = { monthly: 1, quarterly: 3, half_yearly: 6, yearly: 12 };

/** Words: `AdminBusiness.method_<key>`. */
export const SUBSCRIPTION_PAYMENT_METHODS = ["esewa", "khalti", "fonepay", "bank_transfer", "cash", "cheque", "other"] as const;

export type MoneyTotal = { currency: string; amount: string };

export type AttentionItem = {
  tenant_id: string;
  business_name: string;
  plan_name: string;
  status: string;
  billing_cycle: string;
  amount_per_period: string;
  currency: string;
  expiry_date: string;
  days_remaining: number;
  owner_name: string | null;
  owner_phone: string | null;
  owner_email: string | null;
};

export type Overview = {
  businesses: number;
  counts: Record<string, number>;
  mrr: MoneyTotal[];
  at_risk: MoneyTotal[];
  expiring_within_days: number;
  expiring: AttentionItem[];
  overdue: AttentionItem[];
};

export type WebhookEventItem = {
  id: string;
  provider: string;
  event_type: string | null;
  status: string;
  retry_count: number;
  error_message: string | null;
  received_at: string;
  next_retry_at: string | null;
  tenant_id: string | null;
  business_name: string | null;
};

export type WebhookEventPage = {
  items: WebhookEventItem[];
  total: number;
  page: number;
  page_size: number;
  dead_total: number;
};

export type EmailItem = {
  id: string;
  kind: string;
  to_email: string;
  status: "queued" | "sending" | "sent" | "failed" | "dead";
  attempts: number;
  last_error: string | null;
  created_at: string;
  sent_at: string | null;
  next_attempt_at: string | null;
  business_name: string | null;
};

export type EmailPage = {
  items: EmailItem[];
  total: number;
  page: number;
  page_size: number;
  problem_total: number;
  configured: boolean;
};

/** Requests from the public website (backend/app/api/v1/platform/website_requests.py). */
export type WaitingRequests = { contact: number; deletion: number };

export type RequestPage<Row> = { items: Row[]; total: number; page: number; page_size: number };

export type ContactRequestItem = {
  id: string;
  name: string;
  shop_name: string | null;
  status: "new" | "handled";
  created_at: string;
};

export type ContactRequestDetail = ContactRequestItem & {
  phone: string;
  email: string | null;
  channels: string[];
  message: string;
  locale: string;
  staff_note: string | null;
  handled_at: string | null;
  handled_by_name: string | null;
};

export type DeletionRequestItem = {
  id: string;
  code: string;
  source: "form" | "meta";
  who: "customer" | "owner" | "staff" | null;
  shop_name: string | null;
  status: "received" | "working" | "done" | "refused";
  created_at: string;
};

export type DeletionRequestDetail = DeletionRequestItem & {
  identifier: string | null;
  contact: string | null;
  locale: string | null;
  staff_note: string | null;
  closed_at: string | null;
  details_cleared_at: string | null;
  handled_by_name: string | null;
};
