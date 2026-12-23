import { AdminShell } from "@/components/admin-shell";

import { OverviewView } from "./overview-view";

export const metadata = { title: "Overview · Admin" };

export default function OverviewPage() {
  return (
    <AdminShell>
      <OverviewView />
    </AdminShell>
  );
}
