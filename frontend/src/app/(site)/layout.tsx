import { IntlScope } from "@/components/intl-scope";
import { SiteShell } from "@/components/site";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <IntlScope>
      <SiteShell>{children}</SiteShell>
    </IntlScope>
  );
}
