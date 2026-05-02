import { Component, computed, signal } from '@angular/core';
import { RtCard } from "../../../../shared/components/rt-card/rt-card";
import { RtInput } from "../../../../shared/components/rt-input/rt-input";

interface GeneralSettings {
  toleranceRadius: number;
  autoAssignVehicles: boolean;
  realTimeTrafficOptimization: boolean;
}

@Component({
  selector: 'app-settings-general',
  imports: [RtCard, RtInput],
  templateUrl: './settings-general.html',
})

export class SettingsGeneral { 
  settings = signal<GeneralSettings>({
    toleranceRadius: 50,
    autoAssignVehicles: true,
    realTimeTrafficOptimization: false,
  });
  isDirty = signal(false);
  radiusLabel = computed(() => `${this.settings().toleranceRadius}m`);


  updateRadius(value: number): void {
    this.settings.update((s) => ({ ...s, toleranceRadius: value }));
    this.isDirty.set(true);
  }

  toggleAutoAssign(): void {
    this.settings.update((s) => ({
      ...s,
      autoAssignVehicles: !s.autoAssignVehicles,
    }));
    this.isDirty.set(true);
  }

  toggleTrafficOptimization(): void {
    this.settings.update((s) => ({
      ...s,
      realTimeTrafficOptimization: !s.realTimeTrafficOptimization,
    }));
    this.isDirty.set(true);
  }

  saveChanges(): void {
    // TODO: call service to persist settings
    console.log('Saving settings:', this.settings());
    this.isDirty.set(false);
  }

  cancel(): void {
    this.settings.set({
      toleranceRadius: 50,
      autoAssignVehicles: true,
      realTimeTrafficOptimization: false,
    });
    this.isDirty.set(false);
  }

  get radiusCircleSize(): number {
    // Map 10–200m → 40px–140px for preview circle diameter
    const r = this.settings().toleranceRadius;
    return 40 + ((r - 10) / 190) * 100;
  }
}
