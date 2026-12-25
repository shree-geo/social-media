import { TenantsList } from "./tenants-list";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("businesses_admin");

export default function TenantsPage() {
  return <TenantsList />;
}
