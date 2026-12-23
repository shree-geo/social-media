import { AdminShell } from "@/components/admin-shell";

import { AdminAccountView } from "./account-view";

export const metadata = { title: "My account · Admin" };

export default function AdminAccountPage() {
  return (
    <AdminShell>
      <AdminAccountView />
    </AdminShell>
  );
}
