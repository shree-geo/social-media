import { MessengerWizard } from "../messenger/messenger-wizard";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("connect_your_instagram_account");

export default function ConnectInstagramPage() {
  return <MessengerWizard channel="instagram" />;
}
