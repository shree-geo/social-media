import { StaffView } from "./staff-view";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("staff");

export default function StaffPage() {
  return <StaffView />;
}
