import { Injectable, signal, computed, effect, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

/**
 * Modos de tema disponibles.
 * - 'light': fuerza modo claro
 * - 'dark': fuerza modo oscuro
 * - 'system': sigue prefers-color-scheme del SO
 */
export type ThemeMode = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'rt-theme-mode';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  /** Preferencia del sistema operativo */
  private readonly systemPrefersDark = signal(this.getSystemPreference());

  /** Modo seleccionado por el usuario (persiste en localStorage) */
  readonly mode = signal<ThemeMode>(this.getStoredMode());

  /** Si el tema activo es dark (resuelve 'system' a su valor real) */
  readonly isDark = computed(() => {
    const currentMode = this.mode();
    if (currentMode === 'system') return this.systemPrefersDark();
    return currentMode === 'dark';
  });

  /** Clase CSS que debe ir en <html>: 'dark' | 'light' */
  readonly resolvedTheme = computed<'dark' | 'light'>(() =>
    this.isDark() ? 'dark' : 'light'
  );

  constructor() {
    // Efecto: sincroniza clase en <html> y persiste en localStorage
    effect(() => {
      if (!this.isBrowser) return;

      const theme = this.resolvedTheme();
      const mode = this.mode();
      const html = document.documentElement;

      // Aplicar clase .dark o .light
      html.classList.remove('dark', 'light');
      html.classList.add(theme);

      // Persistir preferencia del usuario
      localStorage.setItem(STORAGE_KEY, mode);
    });

    // Escuchar cambios en prefers-color-scheme del sistema
    if (this.isBrowser) {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      mediaQuery.addEventListener('change', (e) => {
        this.systemPrefersDark.set(e.matches);
      });
    }
  }

  /** Cambiar modo de tema */
  setMode(mode: ThemeMode): void {
    this.mode.set(mode);
  }

  /** Toggle rápido entre light y dark (ignora system) */
  toggle(): void {
    this.mode.set(this.isDark() ? 'light' : 'dark');
  }

  /** Ciclar: light → dark → system → light */
  cycle(): void {
    const order: ThemeMode[] = ['light', 'dark', 'system'];
    const currentIndex = order.indexOf(this.mode());
    this.mode.set(order[(currentIndex + 1) % order.length]);
  }

  private getSystemPreference(): boolean {
    if (!this.isBrowser) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  private getStoredMode(): ThemeMode {
    if (!this.isBrowser) return 'system';
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
    return 'system';
  }
}
