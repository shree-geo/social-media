/**
 * The chat channels the app knows, in one place (mirrors backend app/integrations/catalog.py).
 * Adding a channel: an entry here plus a --color-<key> token in styles/theme.css.
 */
export const CHAT_CHANNELS = [
  { key: "whatsapp", label: "WhatsApp", dot: "bg-whatsapp" },
  { key: "messenger", label: "Messenger", dot: "bg-messenger" },
  { key: "instagram", label: "Instagram", dot: "bg-instagram", maxTextBytes: 1000 },
] as const;

export type Channel = (typeof CHAT_CHANNELS)[number]["key"];

export const CHANNEL_LABEL: Record<string, string> = Object.fromEntries(CHAT_CHANNELS.map((c) => [c.key, c.label]));

export const CHANNEL_DOT: Record<string, string> = Object.fromEntries(CHAT_CHANNELS.map((c) => [c.key, c.dot]));

/** Longest text a channel accepts in one message, in UTF-8 bytes (Nepali letters take 3 bytes each). */
export function maxTextBytes(channel: string): number | null {
  const entry = CHAT_CHANNELS.find((c) => c.key === channel);
  return entry && "maxTextBytes" in entry ? entry.maxTextBytes : null;
}
