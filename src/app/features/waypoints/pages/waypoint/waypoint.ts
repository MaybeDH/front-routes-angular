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
import { OfflineDisabled } from '../../../../core/offline/offline-disabled.directive';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { form, FormField, minLength, required, validate } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import { ArrowLeft, LucideAngularModule, Save } from 'lucide-angular';
import { of, tap } from 'rxjs';
import { ToastService } from '../../../../core/services/toast.service';
import { VisitFrequency, VisitFrequencyLabel } from '../../../../models/enums/visit-frequency.enum';
import { CreateWaypointDto } from '../../../../models/waypoint/dtos/create-waypoint.dto';
import {
  LatLng,
  LocationPicker,
} from '../../../../shared/components/maps/location-picker/location-picker';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtInput } from '../../../../shared/components/rt-input/rt-input';
import { validateTimeWindow } from '../../../../shared/validators/time-window.validator';
import { WaypointService } from '../../services/waypoints.service';

const PHONE_PATTERN = /^\+591\s?[2-9]\d{7}$/;
const PHONE_LOCAL_PATTERN = /^[2-9]\d{7}$/;

@Component({
  selector: 'waypoint-page',
  imports: [OfflineDisabled, FormField, LucideAngularModule, LocationPicker, RtButton, RtInput],
  templateUrl: './waypoint.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: block;
    }
  `,
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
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

  /** Dirección textual vigente en el momento en que se movió el pin. null = no hay divergencia pendiente. */
  private readonly addressAtPinMove = signal<string | null>(null);

  /** El usuario tildó explícitamente la casilla de confirmación. */
  protected readonly locationConfirmed = signal(false);
  /** Estado (dirección + coordenada) tal como el usuario lo afirmó. null = nunca afirmado. */
  private readonly verifiedSnapshot = signal<{ address: string; lat: number; lng: number } | null>(
    null,
  );

  /** La afirmación sigue vigente solo si nada cambió desde entonces. */
  protected readonly locationVerified = computed(() => {
    const s = this.verifiedSnapshot();
    if (!s) return false;
    const m = this.model();
    return s.address.trim() === m.address.trim() && s.lat === m.latitude && s.lng === m.longitude;
  });

  /** Hay dirección + ubicación, pero sin afirmación vigente. */
  protected readonly needsVerification = computed(() => {
    const m = this.model();
    return (
      (m.address ?? '').trim().length > 0 &&
      m.latitude !== 0 &&
      m.longitude !== 0 &&
      !this.locationVerified()
    );
  });

  protected onVerifyChange(checked: boolean): void {
    if (!checked) {
      this.verifiedSnapshot.set(null);
      return;
    }
    const m = this.model();
    this.verifiedSnapshot.set({ address: m.address, lat: m.latitude, lng: m.longitude });
  }

  protected waypointForm = form(this.model, (path) => {
    required(path.name, { message: 'Nombre es requerido' });
    minLength(path.name, 3);
    validate(path.latitude, (ctx) =>
      ctx.value() === 0 ? [{ kind: 'required', message: 'Latitud es requerida' }] : [],
    );
    validate(path.longitude, (ctx) =>
      ctx.value() === 0 ? [{ kind: 'required', message: 'Longitud es requerida' }] : [],
    );
    // FIX: pattern() valida el string vacío contra la regex y falla siempre que
    // el teléfono no tenga ya el formato +591 XXXXXXXX (lo que rompe la edición
    // de registros legacy o sin teléfono). Ahora solo se valida si hay un valor.
    validate(path.contactPhone, (ctx) => {
      const value = ctx.value();
      if (!value || !value.trim()) return [];
      return PHONE_LOCAL_PATTERN.test(value)
        ? []
        : [{ kind: 'pattern', message: 'Formato inválido. Ej: 71234567' }];
    });
    validateTimeWindow(path.defaultDeliveryWindowStart, path.defaultDeliveryWindowEnd);
  });
  private stripPhonePrefix(phone: string | null | undefined): string {
    if (!phone) return '';
    return phone.replace(/^\+591\s?/, '').trim();
  }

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
              // contactPhone: waypoint.contactPhone ?? '',
              contactPhone: this.stripPhonePrefix(waypoint.contactPhone),
              zone: waypoint.zone ?? '',
              visitFrequency: waypoint.visitFrequency as VisitFrequency,
              notes: waypoint.notes ?? '',
              defaultDeliveryWindowStart: waypoint.defaultDeliveryWindowStart ?? '',
              defaultDeliveryWindowEnd: waypoint.defaultDeliveryWindowEnd ?? '',
            });
            if (waypoint.locationConfirmed && waypoint.address?.trim()) {
              this.verifiedSnapshot.set({
                address: waypoint.address,
                lat: waypoint.location.coordinates[1],
                lng: waypoint.location.coordinates[0],
              });
            }
          },
          error: () => this.goBack(),
        }),
      );
    },
  });

  /** Evita que el usuario alcance a hacer submit antes de que carguen los datos en edición. */
  protected readonly isLoadingWaypoint = computed(() => this.waypointResource.isLoading());

  protected initialLocation = computed<LatLng | null>(() => {
    const { latitude, longitude } = this.model();
    if (!latitude || !longitude) return null;
    return { lat: latitude, lng: longitude };
  });

  protected onLocationSelected(loc: LatLng): void {
    const prev = this.model();
    const hadLocation = prev.latitude !== 0 && prev.longitude !== 0;
    const moved = hadLocation && (prev.latitude !== loc.lat || prev.longitude !== loc.lng);

    this.model.update((c) => ({ ...c, latitude: loc.lat, longitude: loc.lng }));

    if (moved && prev.address.trim().length > 0) {
      this.addressAtPinMove.set(prev.address);
      this.locationConfirmed.set(false);
    }
  }

  protected onLocationCleared(): void {
    this.model.update((c) => ({ ...c, latitude: 0, longitude: 0 }));
    this.addressAtPinMove.set(null);
    this.locationConfirmed.set(false);
  }

  protected onSubmit(event: Event) {
    event.preventDefault();

    if (this.isLoadingWaypoint()) {
      this.toast.error('Espera', 'Los datos del cliente todavía se están cargando.');
      return;
    }

    this.markAllFieldsAsTouched();

    if (this.waypointForm().invalid()) {
      this.toast.error(
        'Revisa el formulario',
        this.getFirstValidationErrorMessage() ?? 'Hay campos inválidos que impiden guardar.',
      );
      return;
    }

    if (this.needsVerification()) {
      this.toast.error(
        'Confirma la referencia',
        'Marca que la referencia escrita corresponde al punto seleccionado en el mapa.',
      );
      return;
    }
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

  /** Ayuda a diagnosticar/mostrar por qué el submit fue bloqueado, en vez de fallar en silencio. */
  private getFirstValidationErrorMessage(): string | null {
    const f = this.waypointForm;
    const fields = [
      f.name(),
      f.latitude(),
      f.longitude(),
      f.contactPhone(),
      f.defaultDeliveryWindowStart(),
      f.defaultDeliveryWindowEnd(),
    ];
    for (const field of fields) {
      const errors = field.errors();
      if (errors.length > 0) {
        return errors[0].message ?? null;
      }
    }
    return null;
  }

  private buildDto(): CreateWaypointDto {
    const data = this.model();
    const contactPhone = data.contactPhone?.trim() ? `+591 ${data.contactPhone.trim()}` : undefined;
    return {
      name: data.name,
      latitude: Number(Number(data.latitude).toFixed(8)),
      longitude: Number(Number(data.longitude).toFixed(8)),
      ...(data.address?.trim() && { address: data.address.trim() }),
      ...(data.address?.trim() && { locationConfirmed: this.locationVerified() }),
      ...(data.contactName && { contactName: data.contactName }),
      ...(data.contactPhone && { contactPhone }),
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
