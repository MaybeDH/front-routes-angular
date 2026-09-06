import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { OfflineDisabled } from '../../../../../../../core/offline/offline-disabled.directive';
import { WaypointService } from '../../../../../../waypoints/services/waypoints.service';
import { Save, LucideAngularModule } from 'lucide-angular';
import {
  VisitFrequency,
  VisitFrequencyLabel,
} from '../../../../../../../models/enums/visit-frequency.enum';
import { form, minLength, required, FormField } from '@angular/forms/signals';
import { CreateWaypointDto } from '../../../../../../../models/waypoint/dtos/create-waypoint.dto';
import {
  LatLng,
  LocationPicker,
} from '../../../../../../../shared/components/maps/location-picker/location-picker';
import { OverlayRef } from '../../../../../../../shared/overlay';

@Component({
  selector: 'app-create-waypoint-dialog',
  imports: [OfflineDisabled, LocationPicker, FormField, LucideAngularModule],
  templateUrl: './create-waypoint-dialog.html',
  styles: `
    :host {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CreateWaypointDialog {
  private readonly waypointService = inject(WaypointService);
  readonly overlayRef = inject<OverlayRef<boolean>>(OverlayRef);

  public readonly Save = Save;
  protected isLoading = signal(false);

  protected readonly visitFrequencyLabelsList = Object.values(VisitFrequency).map((value) => ({
    value,
    label: VisitFrequencyLabel[value],
  }));

  protected model = signal({
    name: '',
    latitude: 0,
    longitude: 0,
    visitFrequency: VisitFrequency.Daily,
    notes:
      'Fue creada desde la pantalla de asignación de paradas a rutas. Revisar que la información esté completa y correcta.',
  });

  protected waypointForm = form(this.model, (path) => {
    required(path.name, { message: 'Nombre es requerido' });
    minLength(path.name, 3);
    required(path.latitude, { message: 'Latitud es requerida' });
    required(path.longitude, { message: 'Longitud es requerida' });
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

    this.saveWaypoint();
  }

  private buildDto(): CreateWaypointDto {
    const data = this.model();
    return {
      name: data.name,
      latitude: Number(Number(data.latitude).toFixed(8)),
      longitude: Number(Number(data.longitude).toFixed(8)),
      ...(data.visitFrequency && { visitFrequency: data.visitFrequency }),
      ...(data.notes && { notes: data.notes }),
    };
  }
  /** Guardar nueva parada y cerrar diálogo con los datos de la parada creada */
  private saveWaypoint() {
    this.isLoading.set(true);
    this.waypointService.save(this.buildDto()).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.overlayRef.close(true);
      },
      error: (err) => {
        // mostrar toast/snackbar con el error
        this.isLoading.set(false);
      },
    });
  }
}
