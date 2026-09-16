export interface Collaborator {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  status?: boolean;
  role?: string;
  userTenantId: string;
  tenantMembershipActive?: boolean;
}
