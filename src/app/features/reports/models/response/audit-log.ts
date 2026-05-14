export interface AuditLog {
  id: string;
  action: string;
  entity: string;
  userId: string;
  createdAt: string;
  changes: Record<string, unknown>;
}