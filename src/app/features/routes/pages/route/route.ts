import { JsonPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { form, minLength, required, FormField } from '@angular/forms/signals';
import { RouteService } from '../../services/route.service';
import { CreateRouteDto } from '../../../../models/route/dtos/request/create-route.dto';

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
  private readonly routeService = inject(RouteService);

  protected model = signal({
    name: '',
    scheduledDate: '',
    description: '',
    assignedUserId: '',
    waypointIds: [],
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

  onSubmit(event: SubmitEvent) {
    event.preventDefault();

    if (!this.routeForm().valid()) {
      return;
    }
    // const waypointId = this.waypointId();

    // if (!waypointId || waypointId === '0') {
    this.save();
    // } else {
    //   this.updateWaypoint(waypointId);
    // }
  }

  private buildDto(): CreateRouteDto {
    const data = this.model();

    return {
      name: data.name,
      scheduledDate: data.scheduledDate,
      ...(data.description && { description: data.description }),
      ...(data.assignedUserId && { assignedUserId: data.assignedUserId }),
      ...(data.waypointIds && { waypointIds: data.waypointIds }),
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
}
