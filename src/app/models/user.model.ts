export interface User {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  platformRole?: 'superadmin' | null;
  tenantRole?: 'admin' | 'user' | null;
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

export interface UsersData {
  users: User[];
  total: number;
}