export type TenantRole = 'admin' | 'collaborator';

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  platformRole?: 'superadmin' | null;
  tenantRole?: TenantRole | null;
  isActive: boolean;
  lastLogin?: Date;
  createdAt: string;
  updatedAt: string;
}

export interface TenantSummary {
  id: string;
  name: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
}

export interface RegisterResponse {
  id: string;
  email: string;
  fullName: string;
  tokens: AuthTokens;
}

export interface CreateTenantData {
  name: string;
  phone?: string;
  email?: string;
  address?: string;
}

export interface OnboardingResponse {
  tenant: { id: string; name: string; invitationCode: string };
  role: string;
}

export interface TenantByCode {
  tenantId: string;
  tenantName: string;
}

export interface RegisterWithCodeData {
  code: string;
  fullName: string;
  email: string;
  password: string;
  phone?: string;
}

export interface RegisterWithCodeResponse {
  id: string;
  email: string;
  fullName: string;
  tenant: { id: string; name: string };
  tokens: AuthTokens;
}

export interface JoinByCodeResult {
  alreadyMember: boolean;
  joined: boolean;
  tenantId: string;
  tenantName: string;
  message: string;
}

export interface InvitationCode {
  invitationCode: string;
}

export interface UsersData {
  users: User[];
  total: number;
}
