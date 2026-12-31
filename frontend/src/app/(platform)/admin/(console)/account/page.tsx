import { AdminAccountView } from "./account-view";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("my_account_admin");

export default function AdminAccountPage() {
  return <AdminAccountView />;
}
