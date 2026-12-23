export type StaffMember = {
  user_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  roles: string[];
  status: "active" | "disabled";
  must_change_password: boolean;
  mfa_enabled: boolean;
};

export const STAFF_ROLES: { code: string; label: string; hint: string }[] = [
  { code: "OWNER", label: "Owner", hint: "Everything, including other owners" },
  { code: "ADMIN", label: "Admin", hint: "Everything except changing owners" },
  { code: "MANAGER", label: "Manager", hint: "Runs sales, orders and delivery" },
  { code: "SALES", label: "Sales", hint: "Chats, leads and orders" },
  { code: "DELIVERY", label: "Delivery", hint: "Their own deliveries" },
  { code: "ACCOUNTANT", label: "Accountant", hint: "Invoices and payments" },
  { code: "VIEWER", label: "Viewer", hint: "Can look, can't change" },
];

export const roleLabel = (code: string) => STAFF_ROLES.find((r) => r.code === code)?.label ?? code;
