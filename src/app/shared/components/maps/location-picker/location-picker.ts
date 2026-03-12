import { Component, ElementRef, computed, input, output, signal, ViewChild } from '@angular/core';
import L from 'leaflet';
import { MapContainer } from '../map-container/map-container';
import { RtButton } from '../../rt-button/rt-button';
import { LucideAngularModule, ChevronDown, ChevronUp, Info, MapPin } from 'lucide-angular';
export interface LatLng {
  lat: number;
  lng: number;
}
@Component({
  selector: 'app-location-picker',
  imports: [MapContainer, RtButton, LucideAngularModule],
  templateUrl: './location-picker.html',
})
export class LocationPicker {
  initialLocation = input<LatLng | null>(null);
  locationSelected = output<LatLng>();
  height = input<string>('300px');
  showError = input<boolean>(false);

  locationCleared = output<void>();

  protected selectedLocation = signal<LatLng | null>(null);
  protected showHelp = signal(false);
  protected gpsLoading = signal(false);
  protected gpsError = signal<string | null>(null);
  
  protected readonly ChevronDown = ChevronDown;
  protected readonly ChevronUp = ChevronUp;
  protected readonly Info = Info;
  protected readonly MapPin = MapPin;

  protected initialCenter = computed((): L.LatLngExpression => {
    const loc = this.initialLocation();
    return loc ? [loc.lat, loc.lng] : [-17.3895, -66.1568];
  });
  @ViewChild('dialog', { static: true }) dialog!: ElementRef<HTMLDialogElement>;

  private map: L.Map | null = null;
  private marker: L.Marker | null = null;

  protected onMapReady(map: L.Map): void {
    this.map = map;

    const initial = this.initialLocation();
    if (initial) this.placeMarker(initial.lat, initial.lng, false);

    map.on('click', (e: L.LeafletMouseEvent) => {
      this.placeMarker(e.latlng.lat, e.latlng.lng, true);
    });
  }

  protected useMyLocation(): void {
    if (!navigator.geolocation) {
      this.gpsError.set('Tu navegador no soporta geolocalización.');
      return;
    }

    this.gpsLoading.set(true);
    this.gpsError.set(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        this.placeMarker(latitude, longitude, true);
        this.map?.flyTo([latitude, longitude], 17, { animate: true, duration: 1.2 });
        this.gpsLoading.set(false);
      },
      (error) => {
        const messages: Record<number, string> = {
          1: 'Permiso de ubicación denegado.',
          2: 'Ubicación no disponible.',
          3: 'Tiempo de espera agotado.',
        };
        this.gpsError.set(messages[error.code] ?? 'Error desconocido.');
        this.gpsLoading.set(false);
      },
      // Opciones
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }
  private placeMarker(lat: number, lng: number, emitEvent: boolean): void {
    const location: LatLng = { lat, lng };

    if (this.marker) {
      this.marker.setLatLng([lat, lng]);
    } else {
      this.marker = L.marker([lat, lng], {
        draggable: true,
      }).addTo(this.map!);

      this.marker.on('dragend', (e: L.DragEndEvent) => {
        const pos = (e.target as L.Marker).getLatLng();
        const dragged: LatLng = { lat: pos.lat, lng: pos.lng };
        this.selectedLocation.set(dragged);
        this.locationSelected.emit(dragged);
      });
    }

    this.selectedLocation.set(location);

    if (emitEvent) {
      this.locationSelected.emit(location);
    }
  }

  protected clearLocation(): void {
    if (this.marker) {
      this.marker.remove();
      this.marker = null;
    }
    this.selectedLocation.set(null);
    this.locationCleared.emit();
  }

  flyTo(lat: number, lng: number, zoom = 16): void {
    this.map?.flyTo([lat, lng], zoom, { animate: true, duration: 1 });
  }

  openDialog(): void {
    this.dialog.nativeElement.showModal();
  }

  closeDialog(): void {
    this.dialog.nativeElement.close();
  }
}
