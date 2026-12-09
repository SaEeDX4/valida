/** Role mapping between server enums (PRODUCTION-SPEC §4.5) and the
 *  client-facing labels the UI has always used. */

export type ServerRole = "super_admin" | "finance" | "manager" | "employee";
export type ClientRole = "Super Admin" | "Finance" | "Manager" | "Employee";

const TO_LABEL: Record<ServerRole, ClientRole> = {
  super_admin: "Super Admin",
  finance: "Finance",
  manager: "Manager",
  employee: "Employee",
};
const TO_SERVER: Record<ClientRole, ServerRole> = {
  "Super Admin": "super_admin",
  Finance: "finance",
  Manager: "manager",
  Employee: "employee",
};

export const roleToLabel = (r: ServerRole): ClientRole => TO_LABEL[r];
export const labelToRole = (r: ClientRole): ServerRole => TO_SERVER[r];

export type Capability =
  | "users_admin"
  | "employees_view"
  | "employees_edit"
  | "payroll_write"
  | "payroll_approve"
  | "filings_write"
  | "leave_decide"
  | "bank_view"
  | "bank_manage"
  | "audit_view";

const MATRIX: Record<Capability, ServerRole[]> = {
  users_admin: ["super_admin"],
  employees_view: ["super_admin", "finance", "manager"],
  employees_edit: ["super_admin", "finance"],
  payroll_write: ["super_admin", "finance"],
  payroll_approve: ["super_admin", "finance"],
  filings_write: ["super_admin", "finance"],
  leave_decide: ["super_admin", "finance", "manager"],
  bank_view: ["super_admin", "finance", "manager"],
  bank_manage: ["super_admin", "finance"],
  audit_view: ["super_admin", "finance"],
};

export function can(role: ServerRole, cap: Capability): boolean {
  return MATRIX[cap].includes(role);
}
