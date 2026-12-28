import { SettingsForm } from "./settings-form";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("settings_admin");

export default function SettingsPage() {
  return <SettingsForm />;
}
