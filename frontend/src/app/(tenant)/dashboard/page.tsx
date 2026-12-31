import { Dashboard } from "./dashboard";
import { PageFrame } from "@/components/molecules/page-frame";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("home");

export default function DashboardPage() {
  return (
    <PageFrame width="full" className="min-w-0">
      <Dashboard />
    </PageFrame>
  );
}
