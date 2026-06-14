import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { LucideAngularModule, X } from 'lucide-angular';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtBadge, RtBadgeVariant } from '../../../../shared/components/rt-badge/rt-badge';
import { DialogRef } from '../../../../shared/dialog/dialog-ref';
import { DIALOG_DATA } from '../../../../shared/dialog/dialog.tokens';
import { AuditFieldChange, AuditLog } from '../../models/audit-log';

interface ChangeRow {
  field: string;
  old: unknown;
  new: unknown;
  /** true cuando es un diff old/new (UPDATE); false cuando es snapshot (CREATE/DELETE). */
  isDiff: boolean;
}

const ACTION_BADGE: Record<string, RtBadgeVariant> = {
  CREATE: 'success',
  UPDATE: 'warning',
  DELETE: 'danger',
};

@Component({
  selector: 'app-audit-detail-dialog',
  imports: [RtCard, RtButton, RtBadge, LucideAngularModule, DatePipe],
  templateUrl: './audit-detail-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditDetailDialog {
  protected readonly X = X;

  protected readonly dialogRef = inject(DialogRef);
  protected readonly log = inject<AuditLog>(DIALOG_DATA);

  protected readonly actionVariant = computed<RtBadgeVariant>(
    () => ACTION_BADGE[this.log.action] ?? 'neutral',
  );

  protected readonly rows = computed<ChangeRow[]>(() => {
    const changes = this.log.changes;
    if (!changes) return [];
    return Object.entries(changes).map(([field, value]) => {
      if (this.isFieldChange(value)) {
        return { field, old: value.old, new: value.new, isDiff: true };
      }
      return { field, old: null, new: value, isDiff: false };
    });
  });

  protected display(value: unknown): string {
    if (value === null || value === undefined) return '—';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  }

  private isFieldChange(value: unknown): value is AuditFieldChange {
    return (
      typeof value === 'object' &&
      value !== null &&
      'old' in value &&
      'new' in value
    );
  }
}
