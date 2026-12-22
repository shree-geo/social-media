import type { PageInfo } from "@/components/pager";

export type UndeliveredItem = {
  id: string;
  conversation_id: string;
  customer_name: string;
  provider: string;
  channel_name: string | null;
  message_type: string;
  body: string | null;
  created_at: string;
  error_code: string | null;
  reason: string;
  may_have_been_delivered: boolean;
  blocked_reason: string | null;
};

export type UndeliveredPage = PageInfo & { items: UndeliveredItem[] };
