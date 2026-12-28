import { OverviewView } from "./overview-view";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("overview_admin");

export default function OverviewPage() {
  return <OverviewView />;
}
