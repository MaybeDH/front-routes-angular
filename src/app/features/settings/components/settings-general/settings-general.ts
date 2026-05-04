import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { TenantSettingsService } from '../../service/tenant-settings.service';
import { VisitSettings } from '../../../../models/tenant/settings/visit-settings.dto';
import { DetectionMode } from '../../../../models/tenant/settings/enums/detection-mode.enum';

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

  settings = linkedSignal<VisitSettings | undefined>(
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
      // ← typo en tu servicio, cámbialo allá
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
}
