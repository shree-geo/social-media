import { IntlScope } from "@/components/intl-scope";
import { SiteShell } from "@/components/site";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <IntlScope only={["Site", "Common", "States"]}>
      <SiteShell>{children}</SiteShell>
    </IntlScope>
  );
}
