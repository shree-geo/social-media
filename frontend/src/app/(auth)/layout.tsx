import type { ReactNode } from "react";

import { IntlScope } from "@/components/intl-scope";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <IntlScope only={["Auth", "Common", "States"]}>{children}</IntlScope>;
}
