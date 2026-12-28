import type { ReactNode } from "react";

import { IntlScope } from "@/components/intl-scope";

/** Admin text is English for now; this only gives the shared login screens their language. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <IntlScope>{children}</IntlScope>;
}
