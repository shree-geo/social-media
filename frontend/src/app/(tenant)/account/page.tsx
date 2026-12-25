import { AccountView } from "./account-view";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("my_account");

export default function AccountPage() {
  return <AccountView />;
}
