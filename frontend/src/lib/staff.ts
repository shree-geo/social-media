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

/** Role codes in the order they are offered. The words are in `labels.json` (`Role`, `RoleHint`). */
export const STAFF_ROLES = ["OWNER", "ADMIN", "MANAGER", "SALES", "DELIVERY", "ACCOUNTANT", "VIEWER"] as const;
