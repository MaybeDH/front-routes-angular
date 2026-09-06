import {
  Component,
  computed,
  ElementRef,
  HostListener,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { OfflineDisabled } from '../../../../core/offline/offline-disabled.directive';
import { Router, RouterLink } from '@angular/router';
import { LucideAngularModule, AlertTriangle, Bell, BellRing, CheckCheck } from 'lucide-angular';
import { NotificationStore } from '../../../../store/notification.store';
import { NotificationItem } from '../notification-item/notification-item';
import { NotificationType } from '../../../../models/notification/notification-type.enum';

@Component({
  selector: 'app-notification-bell',
  imports: [OfflineDisabled, LucideAngularModule, NotificationItem],
  templateUrl: './notification-bell.html',
  styleUrl: './notification-bell.css',
})
export class NotificationBell {
  private readonly store = inject(NotificationStore);
  private readonly router = inject(Router);

  private readonly container = viewChild.required<ElementRef<HTMLElement>>('container');

  readonly Bell = Bell;
  readonly BellRing = BellRing;
  readonly CheckCheck = CheckCheck;
  readonly AlertTriangle = AlertTriangle;

  private readonly _isOpen = signal(false);
  readonly isOpen = this._isOpen.asReadonly();

  readonly items = this.store.topItems;
  readonly hasUnread = this.store.hasUnread;
  readonly unreadCount = this.store.unreadCount;
  readonly isLoading = this.store.isLoading;
  readonly hasMore = this.store.hasMore;
  readonly loadedFromCache = this.store.loadedFromCache;

  readonly badgeLabel = computed(() => {
    const c = this.unreadCount();
    if (c === 0) return '';
    return c > 9 ? '9+' : String(c);
  });

  readonly isEmpty = computed(() => !this.isLoading() && this.items().length === 0);

  toggle(): void {
    this._isOpen.update((v) => !v);
    if (this._isOpen()) {
      void this.store.loadFirstPage();
    }
  }

  async onRead(id: string): Promise<void> {
    try {
      await this.store.markAsRead(id);
    } catch {
      // Store already reverts on its own
    }
  }

  async onArchive(id: string): Promise<void> {
    try {
      await this.store.archive(id);
    } catch {
      // Store already reverts on its own
    }
  }

  async onMarkAllRead(): Promise<void> {
    await this.store.markAllAsRead();
  }

  async onLoadMore(): Promise<void> {
    await this.store.loadMore();
  }

  async onNotificationClick(id: string): Promise<void> {
    const item = this.items().find((n) => n.id === id);
    if (!item) return;

    await this.onRead(id);
    this._isOpen.set(false);
    this.router.navigateByUrl(this.urlFor(item.type, item.data));
  }

  @HostListener('document:mousedown', ['$event.target'])
  onDocumentMouseDown(target: EventTarget | null): void {
    if (!this._isOpen()) return;

    const root = this.container().nativeElement;
    if (target instanceof Node && !root.contains(target)) {
      this._isOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this._isOpen.set(false);
  }

  private urlFor(type: NotificationType, data: Record<string, unknown> | null): string {
    const d = data ?? {};
    switch (type) {
      case NotificationType.ROUTE_ASSIGNED:
      case NotificationType.ROUTE_UNASSIGNED:
        return d['executionId'] ? `/routes/${d['executionId']}` : '/routes';
      case NotificationType.VISIT_COMPLETED:
      case NotificationType.VISIT_FAILED:
      case NotificationType.VISIT_DELAYED:
      case NotificationType.DELIVERY_PROOF_UPLOADED:
        return d['visitId'] ? `/visits/${d['visitId']}` : '/visits';
      default:
        return '/dashboard';
    }
  }
}
