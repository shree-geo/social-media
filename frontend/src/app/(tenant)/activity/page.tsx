import { ActivityView } from "./activity-view";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("activity");

export default function ActivityPage() {
  return <ActivityView />;
}
