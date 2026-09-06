import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  ApiSuccessResponse,
  ApiPaginatedResponse,
} from '../../../models/api-response.model';
import {
  Notification,
  NotificationFilter,
} from '../../../models/notification/notification.model';
import { PushSubscriptionPayload } from '../../../models/notification/push-subscription.model';
import { SKIP_OFFLINE_CACHE } from '../../../core/constants/http-context-tokens';

@Injectable({ providedIn: 'root' })
export class NotificationApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.baseUrl}/notification`;

  list(filter: NotificationFilter = {}): Observable<{
    items: Notification[];
    total: number;
    page: number;
    limit: number;
  }> {
    let params = new HttpParams();
    if (filter.status) params = params.set('status', filter.status);
    if (filter.page) params = params.set('page', String(filter.page));
    if (filter.limit) params = params.set('limit', String(filter.limit));

    return this.http
      .get<ApiPaginatedResponse<Notification>>(this.baseUrl, {
        params,
        // Tiene cache propio (NotificationCacheService), solo la primera pagina.
        context: new HttpContext().set(SKIP_OFFLINE_CACHE, true),
      })
      .pipe(
        map((res) => ({
          items: res.data.items,
          total: res.data.total,
          page: res.data.page,
          limit: res.data.limit,
        })),
      );
  }

  unreadCount(): Observable<number> {
    return this.http
      .get<ApiSuccessResponse<{ count: number }>>(`${this.baseUrl}/unread-count`)
      .pipe(map((res) => res.data.count));
  }

  markAsRead(id: string): Observable<void> {
    return this.http.patch<void>(`${this.baseUrl}/${id}/read`, {});
  }

  markAllAsRead(): Observable<number> {
    return this.http
      .patch<ApiSuccessResponse<{ updated: number }>>(`${this.baseUrl}/read-all`, {})
      .pipe(map((res) => res.data.updated));
  }

  archive(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  vapidKey(): Observable<string> {
    return this.http
      .get<ApiSuccessResponse<{ publicKey: string }>>(`${this.baseUrl}/push/vapid-key`)
      .pipe(map((res) => res.data.publicKey));
  }

  subscribePush(payload: PushSubscriptionPayload): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/push/subscribe`, payload);
  }

  unsubscribePush(endpoint: string): Observable<void> {
    return this.http.request<void>(
      'delete',
      `${this.baseUrl}/push/subscribe`,
      { body: { endpoint } },
    );
  }
}
