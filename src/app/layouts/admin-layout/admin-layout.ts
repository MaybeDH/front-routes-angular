import { Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { RouterOutlet } from '@angular/router';
import { Sidebar } from "../../shared/components/layout/sidebar/sidebar";
import { Header } from "../../shared/components/layout/header/header";
import { NotificationSocketService } from '../../core/notification/notification-socket.service';
import { NotificationStore } from '../../store/notification.store';

@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, Sidebar, Header],
  templateUrl: './admin-layout.html',
})
export class AdminLayout implements OnInit {
  private readonly notificationSocket = inject(NotificationSocketService);
  private readonly notificationStore = inject(NotificationStore);
  private readonly router = inject(Router);

  ngOnInit(): void {
    this.notificationSocket.connect();
    void this.notificationStore.refreshUnreadCount();

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data?.type === 'notification-click' && event.data.url) {
          this.router.navigateByUrl(event.data.url);
        }
      });
    }
  }
}
