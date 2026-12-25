import { MessengerWizard } from "./messenger-wizard";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("connect_your_facebook_page");

export default function ConnectMessengerPage() {
  return <MessengerWizard />;
}
