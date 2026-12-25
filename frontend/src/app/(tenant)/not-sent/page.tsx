import { NotSentView } from "./not-sent-view";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("not_sent");

export default function NotSentPage() {
  return <NotSentView />;
}
