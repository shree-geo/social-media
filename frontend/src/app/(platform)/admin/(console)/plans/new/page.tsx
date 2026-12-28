import { NewPlanForm } from "./new-plan-form";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("new_package_admin");

export default function NewPlanPage() {
  return <NewPlanForm />;
}
