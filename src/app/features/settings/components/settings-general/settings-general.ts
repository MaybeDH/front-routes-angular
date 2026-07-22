import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { TenantSettingsService } from '../../service/tenant-settings.service';
import { DetectionMode } from '../../../tenant/models/detection-mode.enum';
import { TenantVisitSettings } from '../../../tenant/models/tenant-visit-settings.model';

@Component({
  selector: 'app-settings-general',
  imports: [RtCard],
  templateUrl: './settings-general.html',
})
export class SettingsGeneral {
  private readonly tenantSettingsService = inject(TenantSettingsService);

  private readonly visitSettingsResource = rxResource<any, void>({
    stream: () => this.tenantSettingsService.getVisitSettings(),
  });

  readonly DetectionMode = DetectionMode;

  settings = linkedSignal<TenantVisitSettings | undefined>(
    () => this.visitSettingsResource.value()?.data,
  );

  isDirty = signal(false);
  isSaving = signal(false);
  errorMessage = signal<string | null>(null);

  isLoading = this.visitSettingsResource.isLoading;
  loadError = this.visitSettingsResource.error;

  radiusLabel = computed(() => `${this.settings()?.validationRadiusMeters ?? '—'}m`);

  updateRadius(value: number): void {
    this.settings.update((s) => (s ? { ...s, validationRadiusMeters: value } : s));
    this.isDirty.set(true);
  }

  updateGpsThrottle(value: number): void {
    this.settings.update((s) => (s ? { ...s, gpsThrottleSeconds: value } : s));
    this.isDirty.set(true);
  }

  updateDetectionMode(mode: DetectionMode): void {
    this.settings.update((s) => (s ? { ...s, detectionMode: mode } : s));
    this.isDirty.set(true);
  }

  saveChanges(): void {
    const body = this.settings();
    if (this.isSaving() || !body) return;

    this.isSaving.set(true);
    this.errorMessage.set(null);

    this.tenantSettingsService.upateSettings(body).subscribe({
      // ← typo en tu servicio, cámbialo allá (updateSettings)
      next: () => {
        this.isDirty.set(false);
        this.isSaving.set(false);
      },
      error: (err: unknown) => {
        this.errorMessage.set('Error al guardar. Intenta de nuevo.');
        this.isSaving.set(false);
        console.error(err);
      },
    });
  }

  cancel(): void {
    this.settings.set(this.visitSettingsResource.value()?.data);
    this.isDirty.set(false);
  }

  get radiusCircleSize(): number {
    const r = this.settings()?.validationRadiusMeters ?? 50;
    return 40 + ((r - 10) / 190) * 100;
  }
  readonly visitMinutePresets = [1, 3, 5, 10, 15, 30];

  updateMinimumVisitMinutes(value: number): void {
    const clamped = Math.max(1, Math.min(60, value || 1));
    this.settings.update((s) => (s ? { ...s, minimumVisitMinutes: clamped } : s));
    this.isDirty.set(true);
  }

  incrementMinutes(): void {
    this.updateMinimumVisitMinutes((this.settings()?.minimumVisitMinutes ?? 0) + 1);
  }

  decrementMinutes(): void {
    this.updateMinimumVisitMinutes((this.settings()?.minimumVisitMinutes ?? 2) - 1);
  }
}
