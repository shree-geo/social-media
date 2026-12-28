import { NewTenantForm } from "./new-tenant-form";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("add_a_business_admin");

export default function NewTenantPage() {
  return <NewTenantForm />;
}
