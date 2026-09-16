import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

@Injectable({ providedIn: 'root' })
export class PwaInstallService {
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private deferredPrompt: BeforeInstallPromptEvent | null = null;

  readonly isInstalled = signal(false);
  readonly canInstall = signal(false);

  constructor() {
    if (!isPlatformBrowser(this.platformId)) return;

    this.isInstalled.set(this.isStandalone());

    window.addEventListener('beforeinstallprompt', this.handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', this.handleAppInstalled);
  }

  async install(): Promise<void> {
    if (!this.deferredPrompt) return;

    const prompt = this.deferredPrompt;
    this.deferredPrompt = null;
    this.canInstall.set(false);

    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === 'accepted') {
      this.isInstalled.set(true);
    }
  }

  private readonly handleBeforeInstallPrompt = (event: Event): void => {
    event.preventDefault();
    this.deferredPrompt = event as BeforeInstallPromptEvent;
    this.canInstall.set(true);
  };

  private readonly handleAppInstalled = (): void => {
    this.deferredPrompt = null;
    this.canInstall.set(false);
    this.isInstalled.set(true);
  };

  private isStandalone(): boolean {
    return (
      this.document.defaultView?.matchMedia('(display-mode: standalone)').matches === true ||
      (this.document.defaultView?.navigator as Navigator & { standalone?: boolean }).standalone ===
        true
    );
  }
}