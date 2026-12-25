import { DeliveriesView } from "./deliveries-view";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("deliveries");

export default function DeliveriesPage() {
  return <DeliveriesView />;
}
