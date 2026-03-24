import { JsonPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { form, minLength, required, FormField } from '@angular/forms/signals';
import { RouteService } from '../../services/route.service';
import { CreateRouteDto } from '../../../../models/route/dtos/request/create-route.dto';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, map, of, tap } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';

@Component({
  selector: 'route-page',
  imports: [FormField, JsonPipe],
  templateUrl: './route.html',
  styles: `
    :host {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class Route {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly routeService = inject(RouteService);
  private readonly destroyRef = inject(DestroyRef);

  readonly routeId = input.required<string>();

  protected model = signal({
    name: '',
    scheduledDate: '',
    description: '',
    assignedUserId: '',
    // stops: [],
    optimizeOrder: false,
    startLatitud: 0,
    startLongitud: 0,
    notes: '',
  });

  protected routeForm = form(this.model, (path) => {
    required(path.name, {
      message: 'Nombre es requerido',
    });
    minLength(path.name, 3);
    required(path.scheduledDate, {
      message: 'Fecha programada es requerida',
    });
  });

  protected routeData = rxResource({
    params: () => ({ id: this.routeId() }),
    stream: ({ params }) => {
      if (!params.id || params.id === '0') {
        return of(null);
      }

      return this.routeService.getById(params.id).pipe(
        map((result) => result.data),
        tap((route) => {
          this.model.set({
            ...this.model(),
            name: route.name,
            scheduledDate: route.scheduledDate,
            description: route.description ?? '',
            assignedUserId: route.assignedUserId ?? '',
            // waypointIds: route.stops ?? [],
            // optimizeOrder: route.contactPhone ?? '',
            // startLatitud: route.zone ?? '',
            // startLongitud: route.visitFrequency as VisitFrequency,
            notes: route.notes ?? '',
          });
        }),
        catchError(() => {
          this.goBack();
          return of(null);
        }),
      );
    },
  });

  goBack() {
    this.router.navigate(['/route/search-route'], { relativeTo: this.route });
    throw new Error('Method not implemented.');
  }

  onSubmit(event: SubmitEvent) {
    event.preventDefault();

    if (!this.routeForm().valid()) {
      return;
    }
    const routeId = this.routeId();

    if (!routeId || routeId === '0') {
      this.save();
    } else {
      this.update(routeId);
    }
  }

  private buildDto(): CreateRouteDto {
    const data = this.model();

    return {
      name: data.name,
      scheduledDate: data.scheduledDate,
      ...(data.description && { description: data.description }),
      ...(data.assignedUserId && { assignedUserId: data.assignedUserId }),
      // ...(data.stops && { waypointIds: data.stops }),
      ...(data.optimizeOrder && { optimizeOrder: data.optimizeOrder }),
      ...(data.startLatitud && { startLatitud: data.startLatitud }),
      ...(data.startLongitud && { startLongitud: data.startLongitud }),
      ...(data.notes && { notes: data.notes }),
    };
  }

  private save() {
    this.routeService.save(this.buildDto()).subscribe({
      next: (response) => {
        console.log('Ruta guardada:', response);
      },
      error: (error) => {
        console.error('Error al guardar la ruta:', error);
      },
    });
  }

  private update(id: string) {
    this.routeService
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
