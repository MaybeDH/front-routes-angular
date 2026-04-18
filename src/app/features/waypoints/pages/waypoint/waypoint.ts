import { Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { form, FormField, required, minLength } from '@angular/forms/signals';
import { WaypointService } from '../../services/waypoints.service';
import { CreateWaypointDto } from '../../../../models/waypoint/dtos/create-waypoint.dto';
import { catchError, map, of, tap } from 'rxjs';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { VisitFrequency, VisitFrequencyLabel } from '../../../../models/enums/visit-frequency.enum';
import { LucideAngularModule, Save } from 'lucide-angular';
import {
  LocationPicker,
  LatLng,
} from '../../../../shared/components/maps/location-picker/location-picker';

@Component({
  selector: 'waypoint-page',
  imports: [FormField, LucideAngularModule, LocationPicker],
  templateUrl: './waypoint.html',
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
  private readonly waypointService = inject(WaypointService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  public readonly Save = Save;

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
  });

  protected waypointForm = form(this.model, (path) => {
    required(path.name, { message: 'Nombre es requerido' });
    minLength(path.name, 3);
    required(path.address, { message: 'Dirección es requerida' });
    minLength(path.address, 5);
    required(path.latitude, { message: 'Latitud es requerida' });
    required(path.longitude, { message: 'Longitud es requerida' });
  });

  protected waypoint = rxResource({
    params: () => ({ id: this.waypointId() }),
    stream: ({ params }) => {
      if (!params.id || params.id === '0') {
        return of(null);
      }

      return this.waypointService.getById(params.id).pipe(
        map((result) => result.data),
        tap((waypoint) => {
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
          });
        }),
        catchError(() => {
          this.goBack();
          return of(null);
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
    if (this.waypointForm().invalid()) {
      return;
    }
    const waypointId = this.waypointId();

    if (!waypointId || waypointId === '0') {
      this.saveWaypoint();
    } else {
      this.updateWaypoint(waypointId);
    }
  }

  protected goBack() {
    this.router.navigate(['/waypoint/search-waypoint'], { relativeTo: this.route });
  }

  private buildDto(): CreateWaypointDto {
    const data = this.model();
    return {
      name: data.name,
      address: data.address,
      latitude: Number(Number(data.latitude).toFixed(8)),
      longitude: Number(Number(data.longitude).toFixed(8)),
      ...(data.contactName && { contactName: data.contactName }),
      ...(data.contactPhone && { contactPhone: data.contactPhone }),
      ...(data.zone && { zone: data.zone }),
      ...(data.visitFrequency && { visitFrequency: data.visitFrequency }),
      ...(data.notes && { notes: data.notes }),
    };
  }
  private saveWaypoint() {
    this.waypointService
      .save(this.buildDto())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.goBack(),
        error: (err) => {
          // mostrar toast/snackbar con el error
        },
      });
  }

  private updateWaypoint(id: string) {
    this.waypointService
      .update(id, this.buildDto())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.goBack(),
        error: (err) => {
          // mostrar toast/snackbar con el error
        },
      });
  }
}
