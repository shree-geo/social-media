import { PlansList } from "./plans-list";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("packages_admin");

export default function PlansPage() {
  return <PlansList />;
}
