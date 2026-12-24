import type { ReactNode } from "react";

import { AdminShell } from "@/components/admin-shell";

/** One shell for every console page, so switching pages replaces only the content area. */
export default function ConsoleLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
