import { ChannelsView } from "./channels-view";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("channels");

export default function ChannelsPage() {
  return <ChannelsView />;
}
