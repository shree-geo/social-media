import { AdminShell } from "@/components/admin-shell";

import { DeliveriesView } from "./deliveries-view";

export const metadata = { title: "Failed incoming messages · Admin" };

export default function DeliveriesPage() {
  return (
    <AdminShell>
      <DeliveriesView />
    </AdminShell>
  );
}
