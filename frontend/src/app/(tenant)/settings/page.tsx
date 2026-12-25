import { SettingsView } from "./settings-view";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("settings");

export default function SettingsPage() {
  return <SettingsView />;
}
