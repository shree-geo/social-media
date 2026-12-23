import { AdminShell } from "@/components/admin-shell";

import { EmailsView } from "./emails-view";

export const metadata = { title: "Emails · Admin" };

export default function EmailsPage() {
  return (
    <AdminShell>
      <EmailsView />
    </AdminShell>
  );
}
