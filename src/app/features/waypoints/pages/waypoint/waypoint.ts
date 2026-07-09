import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { form, FormField, required, minLength, validate, pattern } from '@angular/forms/signals';
import { WaypointService } from '../../services/waypoints.service';
import { CreateWaypointDto } from '../../../../models/waypoint/dtos/create-waypoint.dto';
import { catchError, map, of, tap } from 'rxjs';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { VisitFrequency, VisitFrequencyLabel } from '../../../../models/enums/visit-frequency.enum';
import { ArrowLeft, LucideAngularModule, Save } from 'lucide-angular';
import {
  LocationPicker,
  LatLng,
} from '../../../../shared/components/maps/location-picker/location-picker';
import { ToastService } from '../../../../core/services/toast.service';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtInput } from '../../../../shared/components/rt-input/rt-input';
import { validateTimeWindow } from '../../../../shared/validators/time-window.validator';

@Component({
  selector: 'waypoint-page',
  imports: [FormField, LucideAngularModule, LocationPicker, RtButton, RtInput],
  templateUrl: './waypoint.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: block;
    }
  `,
  host: {
    class: 'flex flex-col flex-1 min-h-0 overflow-y-auto px-rt-md sm:px-rt-lg lg:px-rt-xl pt-rt-md',
  },
})
export default class Waypoint {
  // #region Services
  private readonly waypointService = inject(WaypointService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  // #endregion Services

  // #region Icons
  protected readonly Save = Save;
  protected readonly ArrowLeft = ArrowLeft;
  // #endregion
  protected readonly visitFrequencyLabelsList = Object.values(VisitFrequency).map((value) => ({
    value,
    label: VisitFrequencyLabel[value],
  }));

  readonly waypointId = input.required<string>();

  protected model = signal({
    name: '',
    latitude: 0,
    longitude: 0,
    address: '',
    contactName: '',
    contactPhone: '',
    zone: '',
    visitFrequency: VisitFrequency.Daily,
    notes: '',
    defaultDeliveryWindowStart: '',
    defaultDeliveryWindowEnd: '',
  });

  protected waypointForm = form(this.model, (path) => {
    required(path.name, { message: 'Nombre es requerido' });
    minLength(path.name, 3);
    validate(path.latitude, (ctx) =>
      ctx.value() === 0 ? [{ kind: 'required', message: 'Latitud es requerida' }] : [],
    );
    validate(path.longitude, (ctx) =>
      ctx.value() === 0 ? [{ kind: 'required', message: 'Longitud es requerida' }] : [],
    );
    pattern(path.contactPhone, /^\+591\s?[2-9]\d{7}$/, {
      message: 'Formato inválido. Ej: +591 71234567',
    });
    validateTimeWindow(path.defaultDeliveryWindowStart, path.defaultDeliveryWindowEnd);
  });

  protected waypointResource = rxResource({
    params: () => ({ id: this.waypointId() }),
    stream: ({ params }) => {
      if (!params.id || params.id === '0') {
        return of(null);
      }

      return this.waypointService.getById(params.id).pipe(
        tap({
          next: (waypoint) => {
            this.model.set({
              ...this.model(),
              name: waypoint.name,
              address: waypoint.address,
              latitude: waypoint.location.coordinates[1],
              longitude: waypoint.location.coordinates[0],
              contactName: waypoint.contactName ?? '',
              contactPhone: waypoint.contactPhone ?? '',
              zone: waypoint.zone ?? '',
              visitFrequency: waypoint.visitFrequency as VisitFrequency,
              notes: waypoint.notes ?? '',
              defaultDeliveryWindowStart: waypoint.defaultDeliveryWindowStart ?? '',
              defaultDeliveryWindowEnd: waypoint.defaultDeliveryWindowEnd ?? '',
            });
          },
          error: () => this.goBack(),
        }),
      );
    },
  });
  protected initialLocation = computed<LatLng | null>(() => {
    const { latitude, longitude } = this.model();
    if (!latitude || !longitude) return null;
    return { lat: latitude, lng: longitude };
  });

  protected onLocationSelected(loc: LatLng): void {
    this.model.update((c) => ({ ...c, latitude: loc.lat, longitude: loc.lng }));
  }

  protected onLocationCleared(): void {
    this.model.update((c) => ({ ...c, latitude: 0, longitude: 0 }));
  }

  protected onSubmit(event: Event) {
    event.preventDefault();
    this.markAllFieldsAsTouched();
    if (this.waypointForm().invalid()) return;
    const waypointId = this.waypointId();

    if (!waypointId || waypointId === '0') {
      this.saveWaypoint();
    } else {
      this.updateWaypoint(waypointId);
    }
  }
  protected goBack(): void {
    this.router.navigate(['/waypoint/search-waypoint'], { relativeTo: this.route });
  }
  private markAllFieldsAsTouched(): void {
    const f = this.waypointForm;
    f.name().markAsTouched();
    f.latitude().markAsTouched();
    f.longitude().markAsTouched();
    f.address().markAsTouched();
    f.contactName().markAsTouched();
    f.contactPhone().markAsTouched();
    f.zone().markAsTouched();
    f.visitFrequency().markAsTouched();
    f.notes().markAsTouched();
    f.defaultDeliveryWindowStart().markAsTouched();
    f.defaultDeliveryWindowEnd().markAsTouched();
    this.cdr.markForCheck();
  }

  private buildDto(): CreateWaypointDto {
    const data = this.model();
    return {
      name: data.name,
      latitude: Number(Number(data.latitude).toFixed(8)),
      longitude: Number(Number(data.longitude).toFixed(8)),
      ...(data.address && { address: data.address }),
      ...(data.contactName && { contactName: data.contactName }),
      ...(data.contactPhone && { contactPhone: data.contactPhone }),
      ...(data.zone && { zone: data.zone }),
      ...(data.visitFrequency && { visitFrequency: data.visitFrequency }),
      ...(data.notes && { notes: data.notes }),
      ...(data.defaultDeliveryWindowStart &&
        data.defaultDeliveryWindowEnd && {
          defaultDeliveryWindowStart: data.defaultDeliveryWindowStart,
          defaultDeliveryWindowEnd: data.defaultDeliveryWindowEnd,
        }),
    };
  }
  private saveWaypoint() {
    this.waypointService
      .save(this.buildDto())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.toast.success('Cliente guardado', 'El cliente fue creado correctamente.');
          this.goBack();
        },
      });
  }

  private updateWaypoint(id: string) {
    this.waypointService
      .update(id, this.buildDto())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.toast.success('Cliente actualizado', 'El cliente fue actualizado correctamente.');
          this.goBack();
        },
      });
  }
}
