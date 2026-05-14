export type UserRole = 'super_admin' | 'tenant_admin' | 'manager' | 'staff';

export interface TokenPayload {
  sub:      string;        // user id
  tenantId: string | null; // null for super_admin
  role:     UserRole;
  email:    string;
  iat?:     number;
  exp?:     number;
}
