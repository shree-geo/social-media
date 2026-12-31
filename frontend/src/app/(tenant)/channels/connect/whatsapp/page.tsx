import { WhatsAppWizard } from "./whatsapp-wizard";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("connect_whatsapp");

export default function ConnectWhatsAppPage() {
  return <WhatsAppWizard />;
}
