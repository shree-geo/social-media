import type { ReactNode } from "react";

import { IntlScope } from "@/components/intl-scope";
import { TenantShell } from "@/components/tenant-shell";

export default function TenantLayout({ children }: { children: ReactNode }) {
  return (
    <IntlScope>
      <TenantShell>{children}</TenantShell>
    </IntlScope>
  );
}
