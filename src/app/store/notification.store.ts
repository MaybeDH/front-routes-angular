import { computed, inject, Injectable, Injector, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { NotificationApiService } from '../features/notification/services/notification-api.service';
import {
  Notification,
  NotificationFilter,
} from '../models/notification/notification.model';
import { withCacheFallback } from '../core/offline/cache-fallback';
import {
  NotificationCacheService,
  NotificationPage,
} from '../core/services/notification-cache.service';
import { AuthStore } from './auth.store';

@Injectable({ providedIn: 'root' })
export class NotificationStore {
  private readonly api = inject(NotificationApiService);
  private readonly cache = inject(NotificationCacheService);
  private readonly injector = inject(Injector);

  private readonly _items = signal<Notification[]>([]);
  private readonly _unreadCount = signal<number>(0);
  private readonly _isLoading = signal<boolean>(false);
  private readonly _page = signal<number>(1);
  private readonly _hasMore = signal<boolean>(false);
  private readonly _loadedFromCache = signal<boolean>(false);

  readonly items = this._items.asReadonly();
  readonly unreadCount = this._unreadCount.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly hasMore = this._hasMore.asReadonly();
  /** La lista mostrada salio del cache local: puede no estar al dia. */
  readonly loadedFromCache = this._loadedFromCache.asReadonly();

  readonly hasUnread = computed(() => this._unreadCount() > 0);

  readonly topItems = computed(() => this._items().slice(0, 10));

  /**
   * Primera pagina con respaldo local: si la red falla y hay algo guardado se
   * muestra eso en lugar de una lista vacia. Sin nada guardado el error sigue
   * propagando igual que antes.
   *
   * AuthStore se inyecta perezosamente porque el propio AuthStore depende de
   * este store; pedirlo en el campo crearia un ciclo en la construccion.
   */
  async loadFirstPage(filter: NotificationFilter = {}): Promise<void> {
    this._isLoading.set(true);
    try {
      const request = this.api.list({ ...filter, page: 1, limit: filter.limit ?? 20 });
      const tenantId = this.injector.get(AuthStore).activeTenantId();

      const result = await firstValueFrom(
        tenantId
          ? request.pipe(
              withCacheFallback<NotificationPage>(
                {
                  save: (page) => this.cache.save(tenantId, page),
                  load: () => this.cache.get(tenantId),
                },
                (usedCache) => this._loadedFromCache.set(usedCache),
              ),
            )
          : request,
      );
      this._items.set(result.items);
      this._page.set(1);
      this._hasMore.set(result.items.length < result.total);
    } finally {
      this._isLoading.set(false);
    }
  }

  async loadMore(filter: NotificationFilter = {}): Promise<void> {
    if (this._isLoading() || !this._hasMore()) return;

    this._isLoading.set(true);
    const nextPage = this._page() + 1;
    try {
      const result = await firstValueFrom(
        this.api.list({ ...filter, page: nextPage, limit: filter.limit ?? 20 }),
      );
      this._items.update((current) => [...current, ...result.items]);
      this._page.set(nextPage);

      const totalLoaded = this._items().length;
      this._hasMore.set(totalLoaded < result.total);
    } finally {
      this._isLoading.set(false);
    }
  }

  async refreshUnreadCount(): Promise<void> {
    const count = await firstValueFrom(this.api.unreadCount());
    this._unreadCount.set(count);
  }

  prepend(notification: Notification): void {
    this._items.update((current) => [notification, ...current]);
    if (!notification.readAt) {
      this._unreadCount.update((c) => c + 1);
    }
  }

  setUnreadCount(count: number): void {
    this._unreadCount.set(count);
  }

  async markAsRead(id: string): Promise<void> {
    const previous = this._items();
    const target = previous.find((n) => n.id === id);
    if (!target || target.readAt) return;

    const now = new Date().toISOString();
    this._items.set(previous.map((n) => (n.id === id ? { ...n, readAt: now } : n)));
    this._unreadCount.update((c) => Math.max(0, c - 1));

    try {
      await firstValueFrom(this.api.markAsRead(id));
    } catch (err) {
      this._items.set(previous);
      await this.refreshUnreadCount();
      throw err;
    }
  }

  async markAllAsRead(): Promise<void> {
    const previous = this._items();
    const previousCount = this._unreadCount();

    const now = new Date().toISOString();
    this._items.set(previous.map((n) => (n.readAt ? n : { ...n, readAt: now })));
    this._unreadCount.set(0);

    try {
      await firstValueFrom(this.api.markAllAsRead());
    } catch (err) {
      this._items.set(previous);
      this._unreadCount.set(previousCount);
      throw err;
    }
  }

  async archive(id: string): Promise<void> {
    const previous = this._items();
    const target = previous.find((n) => n.id === id);
    if (!target) return;

    this._items.set(previous.filter((n) => n.id !== id));
    if (!target.readAt) this._unreadCount.update((c) => Math.max(0, c - 1));

    try {
      await firstValueFrom(this.api.archive(id));
    } catch (err) {
      this._items.set(previous);
      await this.refreshUnreadCount();
      throw err;
    }
  }

  applyReadEvent(id: string, readAt: string): void {
    this._items.update((items) =>
      items.map((n) => (n.id === id ? { ...n, readAt } : n)),
    );
  }

  reset(): void {
    this._items.set([]);
    this._unreadCount.set(0);
    this._page.set(1);
    this._hasMore.set(false);
  }
}
