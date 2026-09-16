import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { OfflineDisabled } from '../../../../core/offline/offline-disabled.directive';
import { rxResource } from '@angular/core/rxjs-interop';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { TenantSettingsService } from '../../service/tenant-settings.service';
import { DetectionMode } from '../../../tenant/models/detection-mode.enum';
import { TenantVisitSettings } from '../../../tenant/models/tenant-visit-settings.model';
import { VisitSettingsService } from '../../../routes/services/visit-settings.service';
import { ApiSuccessResponse } from '../../../../models/api-response.model';

@Component({
  selector: 'app-settings-general',
  imports: [OfflineDisabled, RtCard],
  templateUrl: './settings-general.html',
})
export class SettingsGeneral {
  private readonly tenantSettingsService = inject(TenantSettingsService);
  private readonly visitSettingsService = inject(VisitSettingsService);

  private readonly visitSettingsResource = rxResource<
    ApiSuccessResponse<TenantVisitSettings>,
    void
  >({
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

  readonly visitMinutes = computed(() =>
    Math.floor((this.settings()?.minimumVisitDurationSeconds ?? 0) / 60),
  );

  readonly visitSeconds = computed(
    () => (this.settings()?.minimumVisitDurationSeconds ?? 0) % 60,
  );

  readonly minimumVisitDurationLabel = computed(() => {
    const totalSeconds = this.settings()?.minimumVisitDurationSeconds;
    if (!totalSeconds) return '—';

    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const parts: string[] = [];

    if (hours > 0) parts.push(`${hours} ${hours === 1 ? 'hora' : 'horas'}`);
    if (minutes > 0) parts.push(`${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}`);
    if (seconds > 0) parts.push(`${seconds} ${seconds === 1 ? 'segundo' : 'segundos'}`);

    return parts.join(', ');
  });

  updateRadius(value: number): void {
    const radius = Math.max(10, Math.min(100, Math.trunc(value || 0)));
    this.settings.update((s) => (s ? { ...s, validationRadiusMeters: radius } : s));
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

    this.tenantSettingsService.updateSettings(body).subscribe({
      next: () => {
        this.visitSettingsService.clearCache();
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
    const r = Math.max(10, Math.min(100, this.settings()?.validationRadiusMeters ?? 50));
    return 40 + ((r - 10) / 90) * 100;
  }
  readonly visitMinutePresets = [2, 3, 5];

  updateMinimumVisitMinutes(value: number): void {
    const minutes = Math.max(0, Math.trunc(value || 0));
    this.updateMinimumVisitDuration(minutes * 60 + this.visitSeconds());
  }

  applyMinimumVisitPreset(minutes: number): void {
    this.updateMinimumVisitDuration(minutes * 60);
  }

  incrementMinutes(): void {
    this.updateMinimumVisitMinutes(this.visitMinutes() + 1);
  }

  decrementMinutes(): void {
    this.updateMinimumVisitMinutes(this.visitMinutes() - 1);
  }

  updateMinimumVisitSeconds(value: number): void {
    const seconds = Math.max(0, Math.min(59, Math.trunc(value || 0)));
    this.updateMinimumVisitDuration(this.visitMinutes() * 60 + seconds);
  }

  incrementSeconds(): void {
    this.updateMinimumVisitSeconds(this.visitSeconds() + 1);
  }

  decrementSeconds(): void {
    this.updateMinimumVisitSeconds(this.visitSeconds() - 1);
  }

  private updateMinimumVisitDuration(totalSeconds: number): void {
    const duration = Math.max(1, Math.trunc(totalSeconds));
    this.settings.update((s) =>
      s ? { ...s, minimumVisitDurationSeconds: duration } : s,
    );
    this.isDirty.set(true);
  }
}
