import { Component, computed, input, output } from '@angular/core';
import { OfflineDisabled } from '../../../../core/offline/offline-disabled.directive';
import { LucideAngularModule, Check, Trash2 } from 'lucide-angular';
import { Notification } from '../../../../models/notification/notification.model';
import { NotificationType } from '../../../../models/notification/notification-type.enum';

@Component({
  selector: 'app-notification-item',
  imports: [OfflineDisabled, LucideAngularModule],
  templateUrl: './notification-item.html',
})
export class NotificationItem {
  readonly notification = input.required<Notification>();

  readonly read = output<string>();
  readonly archive = output<string>();

  readonly Check = Check;
  readonly Trash2 = Trash2;

  readonly isUnread = computed(() => !this.notification().readAt);

  readonly relativeTime = computed(() => {
    const date = new Date(this.notification().createdAt);
    return formatRelative(date);
  });

  readonly accentClass = computed(() => {
    switch (this.notification().type) {
      case NotificationType.ROUTE_ASSIGNED:
      case NotificationType.ROUTE_UNASSIGNED:
        return 'bg-blue-500';
      case NotificationType.VISIT_COMPLETED:
      case NotificationType.DELIVERY_PROOF_UPLOADED:
        return 'bg-green-500';
      case NotificationType.VISIT_FAILED:
      case NotificationType.SYSTEM_ALERT:
        return 'bg-red-500';
      default:
        return 'bg-gray-500';
    }
  });

  onRead(): void {
    this.read.emit(this.notification().id);
  }

  onArchive(): void {
    this.archive.emit(this.notification().id);
  }
}

function formatRelative(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const min = Math.floor(diffMs / 60_000);
  const hours = Math.floor(min / 60);
  const days = Math.floor(hours / 24);

  if (min < 1) return 'Recién';
  if (min < 60) return `Hace ${min} min`;
  if (hours < 24) return `Hace ${hours} h`;
  if (days === 1) return 'Ayer';
  if (days < 7) return `Hace ${days} días`;

  return date.toLocaleDateString('es-AR', { day: '2-digit', month: 'short' });
}
