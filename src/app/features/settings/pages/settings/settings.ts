import { Component, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RtAlert } from '../../../../shared/components/rt-alert/rt-alert';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { RtInput } from '../../../../shared/components/rt-input/rt-input';
import type { LucideIconData } from 'lucide-angular/src/icons';
import {
  Bell,
  CircleUser,
  MapPin,
  Shield,
  SlidersHorizontal,
  LucideAngularModule,
  Save,
  PackageOpen,
  Check,
  ShieldUser,
} from 'lucide-angular';
import { SettingsTenant } from '../../components/settings-tenant/settings-tenant';
import { Profile } from '../../components/profile/profile';
import { SettingsGeneral } from '../../components/settings-general/settings-general';

type SettingsTab = 'perfil' | 'general' | 'workspace' | 'notificaciones' | 'seguridad';

export interface TabItem {
  id: SettingsTab;
  label: string;
  icon: LucideIconData;
}
@Component({
  selector: 'app-settings',
  imports: [
    RtAlert,
    RtButton,
    RtCard,
    LucideAngularModule,
    SettingsTenant,
    Profile,
    SettingsGeneral,
  ],
  templateUrl: './settings.html',
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
})
export default class Settings {
  protected readonly PackageOpen = PackageOpen;
  protected readonly Save = Save;
  protected readonly Check = Check;
  activeTab = signal<SettingsTab>('perfil');

  isDirty = signal(false);

  tabs: TabItem[] = [
    { id: 'perfil', label: 'Perfil', icon: CircleUser },
    { id: 'general', label: 'General', icon: SlidersHorizontal },
    { id: 'workspace', label: 'Espacio de trabajo', icon: ShieldUser },
    { id: 'seguridad', label: 'Seguridad', icon: Shield },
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
