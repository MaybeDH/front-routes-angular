/** Valor de un campo modificado en una accion UPDATE. */
export interface AuditFieldChange {
  old: unknown;
  new: unknown;
}

export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE' | string;

export interface AuditLog {
  id: string;
  tenantId: string;
  action: AuditAction;
  entity: string | null;
  entityId: string | null;
  /**
   * UPDATE -> { campo: { old, new } }
   * CREATE/DELETE -> { campo: valor } (snapshot)
   */
  changes: Record<string, AuditFieldChange | unknown> | null;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string | null;
  /** Nombre del usuario resuelto desde createdBy (fullName o email). */
  createdByName: string | null;
  updatedBy: string | null;
}
