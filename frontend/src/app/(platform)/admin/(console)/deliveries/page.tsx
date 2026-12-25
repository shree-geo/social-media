import { DeliveriesView } from "./deliveries-view";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("failed_incoming_messages_admin");

export default function DeliveriesPage() {
  return <DeliveriesView />;
}
