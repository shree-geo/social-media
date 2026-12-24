import { CHANNEL_LABEL } from "@/lib/channel-meta";
import { type ChannelThread, type ConversationItem, type ReplyMode } from "@/lib/inbox";
import { formatMoney, type Product, type Variant } from "@/lib/sales";

export const ASK_ADDRESS = "Could you send your delivery address, or share your location pin here?";

export const THANKS = "Dhanyabad! Your order is confirmed. We'll message you when it's on the way.";

export const ASK_PHONE = "Could you share your phone number? It helps us confirm your order and arrange delivery.";

export function productText(p: Product, v: Variant): string {
  const name = p.variants.length > 1 ? `${p.name} (${v.name})` : p.name;
  const price = v.price ? `: ${formatMoney(v.price, "NPR")}` : "";
  const stock = v.stock !== null && Number(v.stock) <= 0 ? " (out of stock right now)" : "";
  return [`${name}${price}${stock}`, p.description, p.website_url].filter(Boolean).join("\n");
}

export function lastWrote(lastInboundAt: string | null): string {
  if (!lastInboundAt) return "never";
  const hours = Math.round((Date.now() - new Date(lastInboundAt).getTime()) / 3_600_000);
  if (hours < 48) return `${hours} hours ago`;
  return `${Math.round(hours / 24)} days ago`;
}

export function windowHours(t: ChannelThread): number {
  if (!t.window_closes_at || !t.last_inbound_at) return 24;
  return Math.round((new Date(t.window_closes_at).getTime() - new Date(t.last_inbound_at).getTime()) / 3_600_000);
}

/** "WhatsApp", or "WhatsApp · Shop number" when the customer has two chats on the same channel. */
export function threadLabel(t: ChannelThread, all: ChannelThread[]): string {
  const name = CHANNEL_LABEL[t.provider] ?? t.provider;
  const shared = all.filter((o) => o.provider === t.provider).length > 1;
  return shared && t.channel_name ? `${name} · ${t.channel_name}` : name;
}

export const MODE_RANK: Record<ReplyMode, number> = { open: 0, human_agent: 1, template: 2, closed: 3 };

export function rank(t: ChannelThread): number {
  return t.channel_connected ? MODE_RANK[t.reply_mode] : 4;
}

/** The chat a reply goes to by default: this one if it can be answered as freely as any, else the newest freest one. */
export function defaultTarget(conversation: ConversationItem): ChannelThread | undefined {
  const threads = conversation.channels;
  const current = threads.find((t) => t.id === conversation.id);
  const best = threads.reduce<ChannelThread | undefined>((b, t) => (!b || rank(t) < rank(b) ? t : b), undefined);
  if (current && (!best || rank(current) <= rank(best))) return current;
  return best ?? current;
}

export const MODE_HINT: Record<ReplyMode, string | undefined> = {
  open: undefined,
  human_agent: "24-hour window closed; a person can still reply",
  template: "24-hour window closed; templates only",
  closed: "Reply window closed on this channel",
};
