import { type ChannelThread, type ConversationItem, type ReplyMode } from "@/lib/inbox";
import { formatMoney, type Product, type Variant } from "@/lib/sales";

/** The text of a product for a reply: name, price, stock note, description, link. */
export function productText(p: Product, v: Variant, outOfStock: string): string {
  const name = p.variants.length > 1 ? `${p.name} (${v.name})` : p.name;
  const price = v.price ? `: ${formatMoney(v.price, "NPR")}` : "";
  const stock = v.stock !== null && Number(v.stock) <= 0 ? ` ${outOfStock}` : "";
  return [`${name}${price}${stock}`, p.description, p.website_url].filter(Boolean).join("\n");
}

export function windowHours(t: ChannelThread): number {
  if (!t.window_closes_at || !t.last_inbound_at) return 24;
  return Math.round((new Date(t.window_closes_at).getTime() - new Date(t.last_inbound_at).getTime()) / 3_600_000);
}

/** "WhatsApp", or "WhatsApp · Shop number" when the customer has two chats on the same channel. */
export function threadLabel(t: ChannelThread, all: ChannelThread[], channelName: (provider: string) => string): string {
  const name = channelName(t.provider);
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
