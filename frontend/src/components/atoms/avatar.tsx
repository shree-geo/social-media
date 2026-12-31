import { CHANNEL_DOT, CHANNEL_LABEL } from "@/lib/channel-meta";
import { cx } from "@/lib/cx";

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function Avatar({ name, channel, size = "md" }: { name: string; channel?: string; size?: "sm" | "md" | "lg" }) {
  const box = { sm: "size-8 text-xs", md: "size-10 text-sm", lg: "size-14 text-lg" }[size];
  return (
    <span className={cx("relative inline-grid shrink-0 place-items-center rounded-full bg-primary-soft font-semibold text-primary", box)}>
      {initials(name)}
      {channel && (
        <span
          className={cx("absolute -right-0.5 -bottom-0.5 size-3.5 rounded-full ring-2 ring-surface", CHANNEL_DOT[channel] ?? "bg-ink-subtle")}
          title={CHANNEL_LABEL[channel]}
          aria-label={CHANNEL_LABEL[channel]}
        />
      )}
    </span>
  );
}

export function ChannelTag({ channel }: { channel: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-ink-muted">
      <span className={cx("size-2 rounded-full", CHANNEL_DOT[channel] ?? "bg-ink-subtle")} aria-hidden />
      {CHANNEL_LABEL[channel] ?? channel}
    </span>
  );
}
