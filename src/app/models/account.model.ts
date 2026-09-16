import { TenantSummary, User } from './user.model';

/**
 * Una sesión completa de una cuenta guardada en el navegador.
 * Cada cuenta (email distinto) mantiene sus propios tokens y tenant activo,
 * lo que permite alternar entre cuentas sin hacer logout/login.
 */
export interface StoredAccount {
  /** ID del usuario (clave de la cuenta). Mientras se inicia sesión es PENDING_ACCOUNT_ID. */
  userId: string;
  email: string;
  fullName: string;
  accessToken: string;
  refreshToken: string;
  /** Tenant activo de esta cuenta (null hasta que el usuario elige uno). */
  activeTenantId: string | null;
  /** Tenants disponibles para esta cuenta (cache para el switcher rápido). */
  tenants: TenantSummary[];
  /** Perfil completo del usuario en el tenant activo. */
  user: User | null;
}

/** Vista ligera de una cuenta para pintar el selector. */
export interface AccountSummary {
  userId: string;
  email: string;
  fullName: string;
  isActive: boolean;
}

/** ID temporal de la cuenta provisional mientras se completa un login. */
export const PENDING_ACCOUNT_ID = '__pending__';
