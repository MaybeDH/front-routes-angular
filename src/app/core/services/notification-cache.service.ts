import { inject, Injectable } from '@angular/core';
import { OfflineDbService } from './offline-db.service';
import { ROUTES_OFFLINE_STORES } from '../offline/routes-offline-db.schema';
import { Notification } from '../../models/notification/notification.model';

/** Forma que devuelve NotificationApiService.list(). */
export interface NotificationPage {
  items: Notification[];
  total: number;
  page: number;
  limit: number;
}

interface CachedNotifications {
  tenantId: string;
  cachedAt: string;
  page: NotificationPage;
}

/**
 * Cache de la PRIMERA pagina de notificaciones, para que abrir la campana sin
 * conexion muestre lo ultimo conocido en lugar de una lista vacia.
 *
 * Solo la primera pagina: `loadMore` es paginacion en vivo y no tiene una
 * respuesta offline razonable. Las notificaciones push siguen llegando por su
 * cuenta a traves del service worker; esto es solo la lista in-app.
 */
@Injectable({ providedIn: 'root' })
export class NotificationCacheService {
  private readonly db = inject(OfflineDbService);

  async save(tenantId: string, page: NotificationPage): Promise<void> {
    const record: CachedNotifications = {
      tenantId,
      cachedAt: new Date().toISOString(),
      page,
    };
    await this.db.put(ROUTES_OFFLINE_STORES.NOTIFICATIONS, record);
  }

  async get(tenantId: string): Promise<NotificationPage | undefined> {
    const record = await this.db.get<CachedNotifications>(
      ROUTES_OFFLINE_STORES.NOTIFICATIONS,
      tenantId,
    );
    return record?.page;
  }
}
