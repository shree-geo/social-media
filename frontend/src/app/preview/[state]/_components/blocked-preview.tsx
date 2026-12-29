"use client";

import { SuspendedNotice, type BlockedStatus } from "@/components/suspended-notice";

export function BlockedPreview({ status }: { status: BlockedStatus }) {
  return <SuspendedNotice status={status} onLogout={() => undefined} />;
}
