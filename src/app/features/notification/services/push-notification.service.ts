import { inject, Injectable, signal } from '@angular/core';
import { SwPush } from '@angular/service-worker';
import { firstValueFrom } from 'rxjs';
import { NotificationApiService } from './notification-api.service';

@Injectable({ providedIn: 'root' })
export class PushNotificationService {
  private readonly swPush = inject(SwPush);
  private readonly api = inject(NotificationApiService);

  private readonly _permissionState = signal<
    'unsupported' | 'default' | 'granted' | 'denied'
  >(this.detectInitialState());

  readonly permissionState = this._permissionState.asReadonly();

  async enable(): Promise<boolean> {
    if (!this.swPush.isEnabled) {
      this._permissionState.set('unsupported');
      return false;
    }

    try {
      const publicKey = await firstValueFrom(this.api.vapidKey());

      const sub = await this.swPush.requestSubscription({
        serverPublicKey: publicKey,
      });

      const json = sub.toJSON();
      await firstValueFrom(
        this.api.subscribePush({
          endpoint: json.endpoint!,
          keys: {
            p256dh: json.keys!['p256dh'],
            auth: json.keys!['auth'],
          },
        }),
      );

      this._permissionState.set('granted');
      return true;
    } catch (err) {
      console.warn('[PushNotification] enable failed', err);
      this._permissionState.set(
        Notification.permission === 'denied' ? 'denied' : 'default',
      );
      return false;
    }
  }

  async disable(): Promise<void> {
    if (!this.swPush.isEnabled) return;

    try {
      const current = await this.swPush.subscription
        .toPromise()
        .catch(() => null);
      if (current) {
        await firstValueFrom(this.api.unsubscribePush(current.endpoint));
        await this.swPush.unsubscribe();
      }
    } catch (err) {
      console.warn('[PushNotification] disable failed', err);
    }

    this._permissionState.set('default');
  }

  private detectInitialState():
    | 'unsupported'
    | 'default'
    | 'granted'
    | 'denied' {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission;
  }
}
