import { Component, DestroyRef, inject, input, signal } from '@angular/core';
import { form, FormField, required, minLength } from '@angular/forms/signals';
import { WaypointService } from '../../services/waypoints.service';
import { CreateWaypointDto } from '../../models/create-waypoint.dto';
import { catchError, of, tap } from 'rxjs';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';

@Component({
  selector: 'app-waypoint',
  imports: [FormField],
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

  readonly waypointId = input.required<string>();

  protected model = signal({
    name: '',
    address: '',
    latitude: 0,
    longitude: 0,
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
        tap(({ name, address, location }) => {
          this.model.set({
            name,
            address,
            latitude: location.coordinates[1],
            longitude: location.coordinates[0],
          });
        }),
        catchError(() => {
          this.goBack();
          return of(null);
        }),
      );
    },
  });

  protected onSubmit() {
    if (!this.waypointForm.name().valid() || !this.waypointForm.address().valid()) {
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
    this.router.navigate(['/waypoints/search-waypoint'], { relativeTo: this.route });
  }

  private buildDto(): CreateWaypointDto {
    const data = this.model();
    return {
      name: data.name,
      address: data.address,
      latitude: Number(data.latitude),
      longitude: Number(data.longitude),
    };
  }

  private saveWaypoint() {
    this.waypointService
      .save(this.buildDto())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.goBack());
  }

  private updateWaypoint(id: string) {
    this.waypointService
      .update(id, this.buildDto())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.goBack());
  }
}
