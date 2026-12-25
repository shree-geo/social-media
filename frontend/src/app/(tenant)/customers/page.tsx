import { CustomersView } from "./customers-view";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("customers");

export default function CustomersPage() {
  return <CustomersView />;
}
