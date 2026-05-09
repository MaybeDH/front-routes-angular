import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class SidebarService {
  // Arranca expandido en desktop, cerrado en mobile
  expanded = signal(window.innerWidth >= 1024);

  toggleSidebar() {
    this.expanded.update((v) => !v);
  }

  closeSidebar() {
    this.expanded.set(false);
  }

  openSidebar() {
    this.expanded.set(true);
  }
}