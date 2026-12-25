import { EmailsView } from "./emails-view";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("emails_admin");

export default function EmailsPage() {
  return <EmailsView />;
}
