import { MessengerWizard } from "../messenger/messenger-wizard";

export const metadata = { title: "Connect your Instagram account" };

export default function ConnectInstagramPage() {
  return <MessengerWizard channel="instagram" />;
}
