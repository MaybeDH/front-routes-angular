import { Component, signal, computed, inject } from '@angular/core';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import type { LucideIconData } from 'lucide-angular/src/icons';
import {
  CircleUser,
  Shield,
  SlidersHorizontal,
  LucideAngularModule,
  Save,
  PackageOpen,
  Check,
  ShieldUser,
  Download,
} from 'lucide-angular';
import { SettingsTenant } from '../../components/settings-tenant/settings-tenant';
import { Profile } from '../../components/profile/profile';
import { SettingsGeneral } from '../../components/settings-general/settings-general';
import { AuthStore } from '../../../../store/auth.store';
import { PwaInstallService } from '../../../../core/services/pwa-install.service';

type SettingsTab = 'perfil' | 'general' | 'workspace' | 'notificaciones';

export interface TabItem {
  id: SettingsTab;
  label: string;
  icon: LucideIconData;
}
@Component({
  selector: 'app-settings',
  imports: [RtButton, RtCard, LucideAngularModule, SettingsTenant, Profile, SettingsGeneral],
  templateUrl: './settings.html',
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
})
export default class Settings {
  private readonly authStore = inject(AuthStore);
  protected readonly pwaInstallService: PwaInstallService = inject(PwaInstallService);

  protected readonly PackageOpen = PackageOpen;
  protected readonly Download = Download;
  protected readonly Save = Save;
  protected readonly Check = Check;
  protected readonly isAdmin = computed(() => this.authStore.isAdmin());
  activeTab = signal<SettingsTab>('perfil');

  isDirty = signal(false);

  /** Tabs disponibles. La tab `workspace` se oculta a Colaboradores en el template. */
  readonly tabs: TabItem[] = [
    { id: 'perfil', label: 'Perfil', icon: CircleUser },
    { id: 'general', label: 'General', icon: SlidersHorizontal },
    { id: 'workspace', label: 'Espacio de trabajo', icon: ShieldUser },
  ];

  readonly readyTabs = new Set<SettingsTab>(['perfil', 'general', 'workspace']);
  isTabReady = computed(() => this.readyTabs.has(this.activeTab()));

  setTab(tab: SettingsTab): void {
    this.activeTab.set(tab);
  }

  saveChanges(): void {
    // TODO: call service to persist settings
    console.log('Saving settings:');
    this.isDirty.set(false);
  }

  cancel(): void {
    console.log('canceling changes');
  }
}
