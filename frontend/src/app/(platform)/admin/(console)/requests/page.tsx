import { Suspense } from "react";

import { pageTitle } from "@/lib/page-title";

import { RequestsView } from "./requests-view";

export const generateMetadata = () => pageTitle("requests_admin");

/** The alert email links to `?tab=deletion` or `?tab=contact`. */
async function Content({ searchParams }: Pick<PageProps<"/admin/requests">, "searchParams">) {
  const { tab } = await searchParams;
  return <RequestsView initialTab={tab === "deletion" ? "deletion" : "contact"} />;
}

export default function RequestsPage({ searchParams }: PageProps<"/admin/requests">) {
  return (
    <Suspense>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
