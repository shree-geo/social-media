import { MoreMenu } from "./more-menu";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("more");

export default function MorePage() {
  return <MoreMenu />;
}
