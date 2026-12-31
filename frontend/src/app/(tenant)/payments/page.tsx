import { PaymentsView } from "./payments-view";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("payments");

export default function PaymentsPage() {
  return <PaymentsView />;
}
