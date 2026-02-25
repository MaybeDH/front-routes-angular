import { Component, DestroyRef, inject, input, signal, effect } from '@angular/core';
import { form, FormField, required, minLength } from '@angular/forms/signals';
import { WaypointService } from '../../services/waypoints.service';
import { CreateWaypointDto } from '../../../../models/waypoint/dtos/create-waypoint.dto';
import { catchError, of, tap } from 'rxjs';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { JsonPipe } from '@angular/common';
import { VisitFrequency, VisitFrequencyLabel } from '../../../../models/enums/visit-frequency.enum';
import { MapContainer } from '../../../../shared/components/maps/map-container/map-container';
import * as L from 'leaflet';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'waypoint-page',
  imports: [FormField, MapContainer, CommonModule],
  templateUrl: './waypoint.html',
  styles: `
    :host {
      display: block;
    }
  `,
})
export default class Waypoint {
  private readonly waypointService = inject(WaypointService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    effect(() => {
      const wp = this.waypoint.value();
      if (wp && this.map) {
        const marker = L.marker([wp.location.coordinates[1], wp.location.coordinates[0]]).addTo(this.map);
        marker.bindPopup(`<b>${wp.name}</b><br>${wp.address}`).openPopup();
        this.map.setView([wp.location.coordinates[1], wp.location.coordinates[0]], 15);
      }
    });
  }

  protected readonly visitFrequencyLabelsList = Object.values(VisitFrequency).map((value) => ({
    value,
    label: VisitFrequencyLabel[value],
  }));

  protected readonly VisitFrequencyLabel = VisitFrequencyLabel;

  private map: L.Map | null = null;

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

  protected isEditing = signal(false);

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

  protected onSubmit(event: Event) {
    event.preventDefault();
    if (!this.waypointForm().valid()) {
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

  protected toggleEdit() {
    this.isEditing.set(!this.isEditing());
  }

  protected onMapReady(map: L.Map) {
    this.map = map;
  }

  protected get mapCenter(): L.LatLngExpression {
    const wp = this.waypoint.value();
    return wp ? [wp.location.coordinates[1], wp.location.coordinates[0]] : [-17.3895, -66.1568];
  }

  private buildDto(): CreateWaypointDto {
    const data = this.model();
    return {
      name: data.name,
      address: data.address,
      latitude: Number(data.latitude),
      longitude: Number(data.longitude),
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
