import { FollowupsView } from "./followups-view";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("follow_ups");

export default function FollowupsPage() {
  return <FollowupsView />;
}
